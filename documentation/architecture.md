# Andaaz architecture

1. The React app requests a pre-signed upload URL from API Gateway.
2. The cooking video is uploaded directly to S3.
3. An upload Lambda starts FFmpeg audio/frame extraction and Amazon Transcribe.
4. A generation Lambda sends the transcript and selected frames to Bedrock Nova 2 Lite.
5. The structured recipe, checkpoints and processing state are stored in DynamoDB.
6. The frontend polls the recipe endpoint and renders recipe and cook-along views.
7. The comparison Lambda evaluates the final dish photo against visual checkpoints.
8. Ingredient JSON preserves the cook's original words, a clearly labelled visual estimate in spoons/grams/cups when unclear, and a scalable ratio anchored to a main ingredient.
9. The browser generates a downloadable recipe-memory PDF containing the final dish photo, both measurement forms, ratios, method and visual checkpoints.
