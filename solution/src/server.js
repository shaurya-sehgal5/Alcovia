
import app from "./app.js";
import { initializeDataStore } from "./services/dataStore.js";

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        await initializeDataStore();

        app.listen(PORT, () => {
            console.log(`Alcovia Tool Layer running on port ${PORT}`);
            console.log(`Health: http://localhost:${PORT}/health`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();
