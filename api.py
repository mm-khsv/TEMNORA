import os

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import time
import uuid

from logger import logger
from rabbitmq import publish_and_wait
from utils.mongo_logger import mongo_request_logger


app = FastAPI(
    title="Smart Refrigerator Agent"
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health")
def health():
    """Liveness/readiness endpoint for the Compose frontend dependency."""
    return {"status": "ok"}


class UserRequest(BaseModel):

    message: str
    thread_id: str = "test"



@app.post("/chat")
def chat(
    request_data: UserRequest
):

    request_id = str(uuid.uuid4())

    start_time = time.perf_counter()

    logger.log(
        "New chat request received",
        name="API"
    )

    message = {
        "message": request_data.message,
        "thread_id": request_data.thread_id,
        "request_id": request_id
    }

    try:

        logger.log(
            f"Sending message to RabbitMQ "
            f"(thread_id={request_data.thread_id})",
            name="API"
        )

        result = publish_and_wait(
            message
        )

        logger.log(
            "Response received from Worker",
            name="API"
        )

        duration_ms = round(
            (
                time.perf_counter()
                - start_time
            ) * 1000,
            2
        )


        if (
            isinstance(result, dict)
            and "error" in result
            and "answer" not in result
        ):

            mongo_request_logger.log_request(
                request_id=request_id,
                message=request_data.message,
                thread_id=request_data.thread_id,
                status_code=500,
                duration_ms=duration_ms,
                before_temperature=None,
                after_temperature=None,
                success=False,
                error=result["error"],
                response=""
            )

            raise HTTPException(
                status_code=500,
                detail=result["error"]
            )


        if (
            not isinstance(result, dict)
            or "answer" not in result
        ):

            logger.log(
                f"Invalid response received "
                f"from Worker: {result}",
                name="API",
                level="error"
            )

            mongo_request_logger.log_request(
                request_id=request_id,
                message=request_data.message,
                thread_id=request_data.thread_id,
                status_code=500,
                duration_ms=duration_ms,
                before_temperature=None,
                after_temperature=None,
                success=False,
                error="Invalid response from agent",
                response=""
            )

            raise HTTPException(
                status_code=500,
                detail="Invalid response from agent"
            )


        success = result.get(
            "success",
            True
        )

        error = result.get(
            "error",
            ""
        )

        if success:
            error = ""

        mongo_request_logger.log_request(
            request_id=request_id,
            message=request_data.message,
            thread_id=request_data.thread_id,
            status_code=200,
            duration_ms=duration_ms,
            before_temperature=result.get(
                "before_temperature"
            ),
            after_temperature=result.get(
                "after_temperature"
            ),
            success=success,
            error=error,
            response=result["answer"]
        )

        return {
            "answer": result["answer"],
            "request_id": result.get("request_id", request_id),
            "before_temperature": result.get("before_temperature"),
            "after_temperature": result.get("after_temperature"),
            "success": success,
            "error": error or None,
        }

    except TimeoutError:

        duration_ms = round(
            (
                time.perf_counter()
                - start_time
            ) * 1000,
            2
        )

        logger.log(
            "Worker response timeout",
            name="API",
            level="error"
        )

        mongo_request_logger.log_request(
            request_id=request_id,
            message=request_data.message,
            thread_id=request_data.thread_id,
            status_code=504,
            duration_ms=duration_ms,
            before_temperature=None,
            after_temperature=None,
            success=False,
            error="Agent processing timeout",
            response=""
        )

        raise HTTPException(
            status_code=504,
            detail="Agent processing timeout"
        )

    except HTTPException:

        raise

    except Exception as e:

        duration_ms = round(
            (
                time.perf_counter()
                - start_time
            ) * 1000,
            2
        )

        logger.log(
            f"RabbitMQ request failed: {e}",
            name="API",
            level="error"
        )

        mongo_request_logger.log_request(
            request_id=request_id,
            message=request_data.message,
            thread_id=request_data.thread_id,
            status_code=500,
            duration_ms=duration_ms,
            before_temperature=None,
            after_temperature=None,
            success=False,
            error=str(e),
            response=""
        )

        raise HTTPException(
            status_code=500,
            detail="Internal server error"
        )
