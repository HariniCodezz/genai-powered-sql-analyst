
from sqlalchemy import create_engine, text, inspect

DATABASE_URL = "mysql+pymysql://root:21harini%40mysql@localhost:3306/ai_sql_analyst"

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
