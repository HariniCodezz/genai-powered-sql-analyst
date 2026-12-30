
"""from sqlalchemy import create_engine, text, inspect

DATABASE_URL = ""

engine = create_engine(DATABASE_URL)


def get_database_schema():
    inspector = inspect(engine)
    schema = {}

    tables = inspector.get_table_names()

    for table in tables:
        columns = inspector.get_columns(table)

        schema[table] = [
            {
                "column": column["name"],
                "type": str(column["type"])
            }
            for column in columns
        ]

    return schema

"""

import os
from sqlalchemy import create_engine, inspect
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise ValueError("DATABASE_URL environment variable is missing")

engine = create_engine(DATABASE_URL)


def get_database_schema():
    inspector = inspect(engine)
    schema = {}

    tables = inspector.get_table_names()

    for table in tables:
        columns = inspector.get_columns(table)

        schema[table] = [
            {
                "column": column["name"],
                "type": str(column["type"])
            }
            for column in columns
        ]

    return schema
