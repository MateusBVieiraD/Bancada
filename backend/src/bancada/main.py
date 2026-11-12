from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from bancada.api.v1.routes.companies import router as companies_router
from bancada.api.v1.routes.customers import router as customers_router
from bancada.api.v1.routes.users import router as users_router

app = FastAPI(title="Bancada")
app.include_router(companies_router, prefix="/api/v1")
app.include_router(customers_router, prefix="/api/v1")
app.include_router(users_router, prefix="/api/v1")


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_request: Request, error: RequestValidationError) -> JSONResponse:
    # Validation errors may contain raw credentials submitted by the client.
    details = [
        {key: issue[key] for key in ("loc", "msg", "type")}
        for issue in error.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})
