import sys
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import traceback
import subprocess
import json
import uuid
import os

app = FastAPI()

origins = [
    "http://localhost:3000", "http://localhost:3001",
    "http://127.0.0.1:3000", "http://127.0.0.1:3001",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class URLItem(BaseModel):
    url: str
    username: str = ""
    password: str = ""

@app.post("/capture") # エンドポイントを/captureに戻す
def capture(item: URLItem):
    if not item.url:
        raise HTTPException(status_code=400, detail="URL is required.")

    task_id = str(uuid.uuid4())
    # 出力ファイルは一意の名前にする
    output_file = os.path.join(os.path.dirname(__file__), f"{task_id}.json")
    
    # playwright_script.pyへのパス
    script_path = os.path.join(os.path.dirname(__file__), "playwright_script.py")

    try:
        command = [
            sys.executable, # 現在のPythonインタプリタ
            script_path,
            item.url,
            output_file
        ]
        # ユーザー名とパスワードがあれば追加
        if item.username:
            command.append(item.username)
        if item.password:
            command.append(item.password)

        # コマンドを実行
        subprocess.run(command, check=True, timeout=180) # タイムアウトを3分に設定

        if not os.path.exists(output_file):
            raise HTTPException(status_code=500, detail="Capture script failed to create output file.")

        with open(output_file, 'r', encoding='utf-8') as f:
            result = json.load(f)
        
        if 'error' in result:
            raise HTTPException(status_code=500, detail=f"Capture failed: {result['error']}")

        return result

    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=408, detail="Capture process timed out.")
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=f"Capture script failed with error: {e}")
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {e}")
    finally:
        # 一時ファイルを削除
        # if os.path.exists(output_file):
        #     os.remove(output_file)
        pass