from sqlalchemy import create_engine, inspect, text

from app.core.database import migrate_legacy_schema


def test_startup_upgrades_existing_chat_table():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE chat_conversations (id VARCHAR(40) PRIMARY KEY)"))
        connection.execute(text("INSERT INTO chat_conversations (id) VALUES ('old-chat')"))

    migrate_legacy_schema(engine)
    migrate_legacy_schema(engine)

    with engine.connect() as connection:
        assert connection.execute(text("SELECT id, consultation_id FROM chat_conversations")).one() == ("old-chat", None)
        indexes = inspect(connection).get_indexes("chat_conversations")
        assert any(index["column_names"] == ["consultation_id"] for index in indexes)
    engine.dispose()
