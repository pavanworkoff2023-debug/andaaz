# Andaaz backend

The production backend remains aligned with the agreed AWS architecture:

- API Gateway for the public HTTP API
- Python Lambda functions for upload, transcription, recipe generation, retrieval, comparison and chat
- S3 for cooking videos, extracted frames and final dish photos
- Amazon Transcribe for speech recognition
- Amazon Bedrock (Nova 2 Lite) for multimodal recipe understanding
- DynamoDB for recipe state and cook-along progress
- FFmpeg in a Lambda layer for audio and frame extraction

The frontend currently uses a local demo flow. Lambda handlers and infrastructure wiring are added once the AWS account is active, without changing the user journey.
