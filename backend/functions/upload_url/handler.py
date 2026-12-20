import json
import re
import uuid

import boto3

s3 = boto3.client("s3")

BUCKET_NAME = "andaaz-video-uploads-pavan-2026"
MAX_SIZE = 500 * 1024 * 1024
ALLOWED_TYPES = {
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
}


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def lambda_handler(event, _context):
    try:
        body = json.loads(event.get("body") or "{}")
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
            "uploadUrl": upload["url"],
            "fields": upload["fields"],
            "key": key,
            "expiresIn": 900,
        })
    except Exception as error:
        print(error)
        return response(500, {"message": "Could not prepare video upload."})
