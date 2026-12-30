
import re
import sqlglot
from sqlglot import exp
from backend.database import get_database_schema


FORBIDDEN_KEYWORDS = {
    "INSERT", "UPDATE", "DELETE", "DROP",
    "ALTER", "TRUNCATE", "CREATE", "REPLACE",
    "GRANT", "REVOKE"
}


def validate_sql(sql: str):
    sql = sql.strip().rstrip(";").strip()

    try:
        parsed = sqlglot.parse_one(sql, read="mysql")
    except Exception:
        return False, "Invalid SQL syntax."

    if not isinstance(parsed, exp.Select):
        return False, "Only SELECT queries are allowed."

    for keyword in FORBIDDEN_KEYWORDS:
        if re.search(rf"\b{keyword}\b", sql, re.IGNORECASE):
            return False, f"Forbidden SQL operation: {keyword}"

    schema = get_database_schema()

    allowed_tables = {
        table.lower(): {col["column"].lower() for col in columns}
        for table, columns in schema.items()
    }

    # Find tables and aliases used in the query
    table_aliases = {}

    for table in parsed.find_all(exp.Table):
        table_name = table.name.lower()

        if table_name not in allowed_tables:
            return False, f"Table not allowed: {table_name}"

        alias = table.alias.lower() if table.alias else table_name
        table_aliases[alias] = table_name

    if not table_aliases:
        return False, "No valid table found."

    # Validate columns
    for column in parsed.find_all(exp.Column):
        column_name = column.name.lower()

        if column_name == "*":
            continue

        table_reference = column.table.lower()

        if table_reference:
            actual_table = table_aliases.get(table_reference)

            if not actual_table:
                return False, f"Unknown table or alias: {table_reference}"

            if column_name not in allowed_tables[actual_table]:
                return False, f"Column not found: {column_name}"

        else:
            matching_tables = [
                table for table in table_aliases.values()
                if column_name in allowed_tables[table]
            ]

            if not matching_tables:
                return False, f"Column not found: {column_name}"

            if len(set(matching_tables)) > 1:
                return False, f"Ambiguous column: {column_name}"

    if not parsed.args.get("limit"):
        sql += " LIMIT 100"

    return True, sql
