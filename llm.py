
import os

account_id = os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
api_token = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()


if account_id and api_token:
    from langchain_openai import ChatOpenAI

    llm = ChatOpenAI(
        base_url=(
            f"https://api.cloudflare.com/client/v4/accounts/"
            f"{account_id}/ai/v1"
        ),
        api_key=api_token,
        model=os.getenv(
            "CLOUDFLARE_MODEL",
            "@cf/google/gemma-4-26b-a4b-it"
        ),
        temperature=0,
        timeout=60,
        max_retries=2,
    )
else:
    class MissingCloudflareCredentials:
        def invoke(self, _messages):
            raise RuntimeError(
                "Assistant is not configured: set CLOUDFLARE_ACCOUNT_ID "
                "and CLOUDFLARE_API_TOKEN in the project .env file, then "
                "restart the worker."
            )

    llm = MissingCloudflareCredentials()
