from app.main import safety_reply


def test_safety_reply_prioritizes_immediate_danger():
    assert "112" in safety_reply("I am trapped during a flood")


def test_safety_reply_gives_shelter_guidance():
    assert "Shelters page" in safety_reply("Where can I find a shelter?")
