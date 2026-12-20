import os
import boto3
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")


def lambda_handler(event, _context):
    recipe_id = event.get("pathParameters", {}).get("recipeId")
    if not recipe_id:
        return {"statusCode": 400, "body": '{"message":"recipeId is required"}'}

    table = dynamodb.Table(os.environ["RECIPES_TABLE"])
    result = table.query(KeyConditionExpression=Key("recipeId").eq(recipe_id))
    items = result.get("Items", [])
    if not items:
        return {"statusCode": 404, "body": '{"message":"Recipe not found"}'}
    return {"statusCode": 200, "body": __import__("json").dumps(items[0])}
