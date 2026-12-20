
import request from "supertest";
import app from "../src/app.js";
import { resetDataStore } from "../src/services/dataStore.js";

beforeEach(async () => {
    await resetDataStore();
});

describe("Alcovia Tool Layer API", () => {

    test("GET /health returns running status", async () => {
        const response = await request(app).get("/health");

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.status).toBe("running");
    });

    test("GET /tools returns all eight tools", async () => {
        const response = await request(app).get("/tools");

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.tools).toHaveLength(8);

        const names = response.body.data.tools.map(tool => tool.name);

        expect(names).toEqual(expect.arrayContaining([
            "list_students",
            "get_roadmap",
            "list_sessions",
            "get_progress",
            "search_faqs",
            "reschedule_session",
            "escalate_to_coach",
            "log_feedback"
        ]));
    });

    test("Tool definitions expose meaningful argument schemas", async () => {
        const response = await request(app).get("/tools");

        const tools = response.body.data.tools;
        const roadmap = tools.find(t => t.name === "get_roadmap");
        const reschedule = tools.find(t => t.name === "reschedule_session");

        expect(roadmap.parameters.required).toContain("student_id");
        expect(reschedule.parameters.required).toEqual(
            expect.arrayContaining(["session_id", "new_datetime"])
        );
    });

    test("Unknown tool returns not_found", async () => {
        const response = await request(app)
            .post("/tools/unknown_tool")
            .send({
                caller_id: "ST001",
                role: "teen",
                args: {}
            });

        expect(response.status).toBe(404);
        expect(response.body.ok).toBe(false);
        expect(response.body.error.code).toBe("not_found");
    });

    test("Invalid request returns invalid_request", async () => {
        const response = await request(app)
            .post("/tools/list_students")
            .send({
                caller_id: "",
                role: "teen",
                args: {}
            });

        expect(response.status).toBe(400);
        expect(response.body.ok).toBe(false);
        expect(response.body.error.code).toBe("invalid_request");
    });

    test("Parent can list their students", async () => {
        const response = await request(app)
            .post("/tools/list_students")
            .send({
                caller_id: "P001",
                role: "parent",
                args: {}
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.students).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ student_id: "ST001" })
            ])
        );
    });

    test("Teen can retrieve their own roadmap", async () => {
        const response = await request(app)
            .post("/tools/get_roadmap")
            .send({
                caller_id: "ST001",
                role: "teen",
                args: {
                    student_id: "ST001"
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data).toBeDefined();
    });

    test("Teen cannot access another student's roadmap", async () => {
        const response = await request(app)
            .post("/tools/get_roadmap")
            .send({
                caller_id: "ST001",
                role: "teen",
                args: {
                    student_id: "ST002"
                }
            });

        expect(response.status).toBe(403);
        expect(response.body.ok).toBe(false);
        expect(response.body.error.code).toBe("forbidden");
    });

    test("Parent can list upcoming sessions for their student", async () => {
        const response = await request(app)
            .post("/tools/list_sessions")
            .send({
                caller_id: "P014",
                role: "parent",
                args: {
                    student_id: "ST014",
                    status: "upcoming"
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.sessions).toBeInstanceOf(Array);
    });


    test("FAQ search returns relevant results", async () => {
        const response = await request(app)
            .post("/tools/search_faqs")
            .send({
                caller_id: "ST004",
                role: "teen",
                args: {
                    query: "how long is a mentor session"
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.results).toBeInstanceOf(Array);
        expect(response.body.data.results.length).toBeGreaterThan(0);
        expect(response.body.data.results[0].faq_id).toBe("F004");
    });


    test("Parent can retrieve progress for their student", async () => {
        const response = await request(app)
            .post("/tools/get_progress")
            .send({
                caller_id: "P012",
                role: "parent",
                args: {
                    student_id: "ST012",
                    from: "2026-11-01",
                    to: "2026-12-21"
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
    });

    test("Parent can reschedule an eligible session", async () => {
        const response = await request(app)
            .post("/tools/reschedule_session")
            .send({
                caller_id: "P014",
                role: "parent",
                args: {
                    session_id: "S005",
                    new_datetime: "2026-12-28T17:30:00+05:30"
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.session.start).toBe(
            "2026-12-28T17:30:00+05:30"
        );
    });

    test("Parent can escalate an issue to the assigned coach", async () => {
        const response = await request(app)
            .post("/tools/escalate_to_coach")
            .send({
                caller_id: "P009",
                role: "parent",
                args: {
                    student_id: "ST009",
                    reason: "mentor_change",
                    summary: "Requesting a mentor change."
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.task.coach_id).toBe("C02");
    });

    test("Teen can submit feedback", async () => {
        const response = await request(app)
            .post("/tools/log_feedback")
            .send({
                caller_id: "ST010",
                role: "teen",
                args: {
                    student_id: "ST010",
                    text: "The workshop was helpful."
                }
            });

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
        expect(response.body.data.feedback.student_id).toBe("ST010");
    });

    test("POST /tools/reset restores the dataset", async () => {
        const response = await request(app).post("/tools/reset");

        expect(response.status).toBe(200);
        expect(response.body.ok).toBe(true);
    });
});
