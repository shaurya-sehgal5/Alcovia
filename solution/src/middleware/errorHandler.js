
export function notFoundHandler(req, res) {
    return res.status(404).json({
        ok: false,
        error: {
            code: "not_found",
            message: "Endpoint not found."
        }
    });
}

export function errorHandler(error, req, res, next) {
    console.error(error);

    if (res.headersSent) {
        return next(error);
    }

    return res.status(500).json({
        ok: false,
        error: {
            code: "invalid_request",
            message: "An unexpected server error occurred."
        }
    });
}
