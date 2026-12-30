from fastapi import FastAPI
from backend.database import engine
from backend.schemas import QueryRequest
from backend.services.gemini import generate_sql
from backend.services.sql_validator import validate_sql
from sqlalchemy import text
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {"message": "AI SQL Analyst API is running"}


@app.get("/test-db")
def test_database():
    from backend.database import get_database_schema

    schema = get_database_schema()

    return {
        "message": "Database connection successful",
        "tables_detected": list(schema.keys()),
        "table_count": len(schema)
    }

@app.post("/query")
def query_database(request: QueryRequest):

    # Step 1: Generate SQL using Gemini
    sql = generate_sql(request.question)

    # Step 2: Validate generated SQL
    is_valid, result = validate_sql(sql)

    if not is_valid:
        return {
            "question": request.question,
            "error": result
        }

    # result contains the validated SQL
    validated_sql = result

    # Step 3: Execute validated SQL
    try:
        with engine.connect() as connection:

            query_result = connection.execute(
                text(validated_sql)
            )

            # Convert database rows into dictionaries
            rows = [
                dict(row._mapping)
                for row in query_result
            ]

        # Step 4: Return actual database results
        return {
            "question": request.question,
            "sql": validated_sql,
            "results": rows
        }

    except Exception as e:
        return {
            "question": request.question,
            "sql": validated_sql,
            "error": str(e)
        }