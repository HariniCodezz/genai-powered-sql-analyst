
import os
from dotenv import load_dotenv
from google import genai
from backend.database import get_database_schema

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY environment variable is missing")

client = genai.Client(api_key=api_key)


def generate_sql(question: str):
    schema = get_database_schema()

    prompt = f"""
You are an SQL assistant for a MySQL database.

Database schema:
{schema}

Rules:
- Generate only MySQL SELECT queries.
- Use only the tables and columns provided in the schema.
- Use JOINs when information from multiple tables is required.
- Do not generate INSERT, UPDATE, DELETE, DROP, ALTER, or TRUNCATE.
- Return only the SQL query.
- Do not include markdown.
- Do not include explanations.

User question:
{question}
"""

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt
    )

    return response.text.strip()


if __name__ == "__main__":
    question = "Which customers are from Chennai?"
    sql = generate_sql(question)
    print(sql)
