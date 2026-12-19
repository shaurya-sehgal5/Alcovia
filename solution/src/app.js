
import express from "express";
import toolsRouter from "./routes/tools.routes.js";

import {
    notFoundHandler,
    errorHandler
} from "./middleware/errorHandler.js";

const app = express();

app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => {
    res.status(200).json({
        ok: true,
        data: {
            status: "running",
            service: "alcovia-tool-layer"
        }
    });
});

app.use("/tools", toolsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
