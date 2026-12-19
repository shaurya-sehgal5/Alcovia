
import express from "express";
import { resetDataStore } from "../services/dataStore.js";
import { getToolDefinitions } from "../tools/registry.js";
import { dispatchTool } from "../tools/dispatcher.js";

const router = express.Router();

router.get("/", (req, res) => {
  res.json({ ok: true, data: { tools: getToolDefinitions() } });
});

// Keep this route before /:toolName.
router.post("/reset", async (req, res, next) => {
  try {
    await resetDataStore();
    res.json({
      ok: true,
      data: { message: "Dataset and action log restored successfully." }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/:toolName", async (req, res, next) => {
  try {
    const { caller_id, role, args } = req.body ?? {};

    const result = await dispatchTool({
      toolName: req.params.toolName,
      callerId: caller_id,
      role,
      args
    });

    const statusCodes = {
      forbidden: 403,
      not_found: 404,
      invalid_request: 400,
      needs_clarification: 400
    };

    res.status(result.ok ? 200 : statusCodes[result.error?.code] ?? 500)
      .json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
