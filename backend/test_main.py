import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

import main


class RegenerateStageTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.database_environment = patch.dict(
            os.environ,
            {"DATABASE_PATH": str(Path(self.temporary_directory.name) / "plans.sqlite3")},
        )
        self.database_environment.start()
        self.client = TestClient(main.app)
        self.client.__enter__()

        self.plan = {
            "project_id": "test-plan",
            "created_at": "2026-01-01T00:00:00+00:00",
            "project_idea": "A test project",
            "project_title": "Test Project",
            "requirements": {"user_stories": ["Existing requirement"]},
            "research": {"best_practices": ["Existing research"]},
            "architecture": {"system_architecture": "Existing architecture"},
            "sprint_plan": {"sprint_1": {"goal": "Existing sprint"}},
            "documentation": {"readme_draft": "Existing documentation"},
        }
        with main.database_connection() as connection:
            connection.execute(
                "INSERT INTO plans "
                "(project_id, created_at, project_idea, project_title, plan_json) "
                "VALUES (?, ?, ?, ?, ?)",
                (
                    self.plan["project_id"],
                    self.plan["created_at"],
                    self.plan["project_idea"],
                    self.plan["project_title"],
                    json.dumps(self.plan),
                ),
            )

    def tearDown(self):
        self.client.__exit__(None, None, None)
        self.database_environment.stop()
        self.temporary_directory.cleanup()

    def test_regeneration_updates_only_selected_stage_and_persists_feedback_context(self):
        regenerated_architecture = {
            "system_architecture": "Updated architecture",
            "components": [{"name": "Chat", "responsibility": "Persist messages"}],
        }
        with patch.object(main, "call_gemini", return_value=regenerated_architecture) as model:
            response = self.client.post(
                "/api/plans/test-plan/regenerate-stage",
                json={"stage_number": 3, "feedback": "Add a chat component."},
            )

        self.assertEqual(response.status_code, 200)
        returned_plan = response.json()
        self.assertEqual(returned_plan["architecture"], regenerated_architecture)
        self.assertEqual(returned_plan["requirements"], self.plan["requirements"])
        self.assertEqual(returned_plan["research"], self.plan["research"])
        self.assertEqual(returned_plan["sprint_plan"], self.plan["sprint_plan"])
        self.assertEqual(returned_plan["documentation"], self.plan["documentation"])

        agent, context = model.call_args.args
        self.assertEqual(agent, "architecture")
        self.assertEqual(context["target_stage"], 3)
        self.assertEqual(context["feedback"], "Add a chat component.")
        self.assertEqual(context["current_stage_output"], self.plan["architecture"])

        persisted_plan = self.client.get("/api/plans/test-plan").json()
        self.assertEqual(persisted_plan["architecture"], regenerated_architecture)

    def test_regeneration_rejects_stage_numbers_outside_the_five_stages(self):
        response = self.client.post(
            "/api/plans/test-plan/regenerate-stage",
            json={"stage_number": 6, "feedback": ""},
        )
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
