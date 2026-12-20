import json
import re
import uuid

import boto3
from botocore.config import Config

BUCKET_NAME = "andaaz-video-uploads-pavan-2026"
MAX_SIZE = 500 * 1024 * 1024
ALLOWED_TYPES = {"video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm"}

s3 = boto3.client(
    "s3",
    region_name="ap-south-1",
    config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}),
)
bedrock = boto3.client(
    "bedrock-runtime",
    region_name="ap-south-1",
    config=Config(connect_timeout=30, read_timeout=840, retries={"max_attempts": 1}),
)


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body, ensure_ascii=False),
    }


def extract_json(text):
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?", "", text).strip()
        text = re.sub(r"```$", "", text).strip()
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("Nova did not return valid recipe JSON.")
    return json.loads(text[start:end + 1])


def prepare_upload(body):
    filename = body.get("filename", "")
    content_type = body.get("contentType", "")
    file_size = int(body.get("fileSize", 0))
    if not filename or content_type not in ALLOWED_TYPES:
        return response(400, {"message": "Only MP4, MOV and WebM videos are allowed."})
    if file_size <= 0 or file_size > MAX_SIZE:
        return response(400, {"message": "Video must be smaller than 500 MB."})

    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "-", filename)
    key = f"uploads/{uuid.uuid4()}-{safe_name}"
    upload = s3.generate_presigned_post(
        Bucket=BUCKET_NAME,
        Key=key,
        Fields={"Content-Type": content_type},
        Conditions=[{"Content-Type": content_type}, ["content-length-range", 1, MAX_SIZE]],
        ExpiresIn=900,
    )
    return response(200, {
        "uploadUrl": upload["url"], "fields": upload["fields"],
        "key": key, "expiresIn": 900,
    })


def analyze_video(body):
    key = body.get("key", "")
    language = body.get("language", "Hindi + English")
    if not key.startswith("uploads/"):
        return response(400, {"message": "Invalid video key."})
    extension = key.rsplit(".", 1)[-1].lower()
    if extension not in {"mp4", "mov", "webm"}:
        return response(400, {"message": "Unsupported video format."})
    s3.head_object(Bucket=BUCKET_NAME, Key=key)

    prompt = f"""
You are Andaaz, an expert at preserving family cooking recipes. Analyze the
complete cooking video. The selected spoken language is {language}. Use speech,
visible ingredients, gestures, quantities, cooking order, timing, texture and
colour changes. Return ONLY valid JSON with exactly this structure:
{{"title":"Recipe name","subtitle":"Preserved from the uploaded family cooking video",
"time":"Estimated total time","servings":4,"difficulty":"Easy, Medium or Hard",
"ingredients":[{{"name":"Ingredient","spoken":"What was said or indicated",
"measure":"Practical estimate","ratio":"Ratio to main ingredient","estimated":true}}],
"steps":[{{"title":"Step title","time":"Duration","text":"Instruction",
"cue":"Visible colour, texture or consistency checkpoint"}}]}}
Include every identifiable ingredient, preserve regional cooking terms, retain
original phrases in spoken, mark inferred quantities estimated, and use 3-12 steps.
"""
    request_body = {
        "schemaVersion": "messages-v1",
        "messages": [{"role": "user", "content": [
            {"video": {"format": extension, "source": {"s3Location": {
                "uri": f"s3://{BUCKET_NAME}/{key}"
            }}}},
            {"text": prompt},
        ]}],
        "inferenceConfig": {"maxTokens": 4000, "temperature": 0.2, "topP": 0.9},
    }
    result = bedrock.invoke_model(
        modelId="apac.amazon.nova-lite-v1:0",
        body=json.dumps(request_body),
        contentType="application/json",
        accept="application/json",
    )
    model_result = json.loads(result["body"].read())
    output_text = model_result["output"]["message"]["content"][0]["text"]
    return response(200, {
        "status": "complete", "key": key, "recipe": extract_json(output_text)
    })


def lambda_handler(event, _context):
    try:
        body = json.loads(event.get("body") or "{}")
        if body.get("action") == "analyze":
            return analyze_video(body)
        return prepare_upload(body)
    except Exception as error:
        print("ANDAAZ ERROR:", repr(error))
        return response(500, {
            "message": "Could not process the cooking video.", "error": str(error)
        })
