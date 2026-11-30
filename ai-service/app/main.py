import asyncio
import json
import logging

from contextlib import asynccontextmanager
from typing import Annotated

import jwt

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import StreamingResponse
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.core.config import settings

logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.app_name,
)

@app.get('/health')
async def health():
    return {"status": "OK"}