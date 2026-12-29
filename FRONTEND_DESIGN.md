# Frostline — Frontend UX/UI Specification

## Product framing
A single-page conversational control surface for the existing simulated refrigerator/freezer agent. It is not a real IoT dashboard and must not imply physical sensor connectivity.

## Primary audience and need
A household user who wants to ask for the current agent-managed temperature state, set a supported temperature, or have a general conversation without learning device commands.

## Information architecture
One page with three zones:
1. Header: product identity, service connection feedback, help/about affordance.
2. Appliance overview: refrigerator and freezer state cards, allowed ranges, explanation of simulated state, supported capabilities.
3. Conversation workspace: assistant identity, session action, conversation history, starter prompts, message composer.

## Primary journey
Open page → see that no state has been fetched yet → choose a starter prompt or type naturally → submit to `POST /chat` → show pending state → render the agent answer → update both appliance cards from `after_temperature` → continue in the same `thread_id`.

## Interactions and feedback
- Starter prompts submit real messages to the existing API.
- The composer disables while a request is pending and shows a thinking indicator.
- API errors and timeouts appear as assistant error messages; the user can retry by sending another message.
- A new chat creates a new UUID-based `thread_id` and clears local conversation history.
- Conversation display is persisted in browser local storage. This is browser-local history, not server-side transcript retrieval.
- Temperature cards remain blank until the API returns agent state; the UI does not fabricate a live reading.

## Visual direction
Dark, cool-toned, calm appliance-control aesthetic. Deep blue-charcoal surfaces, ice-blue accents, restrained teal success state, high contrast text, soft borders, subtle ambient gradients, and line icons. Typography: DM Sans for UI and Manrope for display hierarchy.

## Responsive behavior
- Desktop: appliance summary on the left, conversation panel on the right.
- Tablet: appliance cards and capability summary share the upper area; conversation below.
- Mobile: compact two-card device row, then full-width conversation; capability list is hidden to preserve the primary task.

## Accessibility
Semantic landmarks, labelled message input, button titles/aria labels, keyboard form submission, visible focus styling, text labels in addition to status color, and responsive readable type sizes.

## API contract used
`POST /chat`

Request: `{ "message": string, "thread_id": string }`

Response: `{ "answer": string, "request_id": string, "before_temperature": { "fridge": number, "freezer": number } | null, "after_temperature": { "fridge": number, "freezer": number } | null, "success": boolean, "error": string | null }`

The `before_temperature` and `after_temperature` values are the agent's simulated/checkpointed state, not hardware telemetry. The API enhancement only exposes metadata already returned by the worker and configures local-development CORS; graph/business logic is unchanged.

## Known limitations
- There is no physical-device integration or sensor feed in the current repository.
- There is no API endpoint for listing past conversations; local browser storage is used for the visible transcript.
- API requests are synchronous and may take up to the worker timeout.
