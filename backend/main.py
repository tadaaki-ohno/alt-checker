import asyncio
import json
import base64
import traceback
import time
from urllib.parse import urlparse, urlunparse
import requests
from bs4 import BeautifulSoup

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.common.exceptions import TimeoutException, WebDriverException
from PIL import Image
import io

app = FastAPI()

# CORS設定
origins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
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

# --- HTML解析による画像情報取得 --- #
@app.get("/analyze_html")
def analyze_html(url: str):
    if not url:
        raise HTTPException(status_code=400, detail="URL parameter is required.")
    
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status() # HTTPエラーがあれば例外を発生させる
        soup = BeautifulSoup(response.text, 'html.parser')
        
        images_data = []
        for i, img_tag in enumerate(soup.find_all('img')):
            src = img_tag.get('src')
            alt = img_tag.get('alt')
            
            # 相対URLを絶対URLに変換
            if src and not src.startswith(('http://', 'https://')):
                src = urljoin(url, src)

            images_data.append({
                'id': f'html-img-{i}', # HTML上の出現順序でIDを付与
                'src': src or '',
                'alt': alt or '',
                'status': '設定済み' if alt else '設定なし'
            })
        
        return {"images": images_data}
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch URL: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An error occurred during HTML analysis: {e}")

# --- Seleniumによる画像情報取得（既存のロジック） --- #
@app.get("/analyze_html")
def analyze_html(url: str, username: str = "", password: str = ""):
    if not url:
        raise HTTPException(status_code=400, detail="URL parameter is required.")
    
    try:
        auth = (username, password) if username and password else None
        response = requests.get(url, timeout=10, auth=auth)
        response.raise_for_status() # HTTPエラーがあれば例外を発生させる
        soup = BeautifulSoup(response.text, 'html.parser')
        
        images_data = []
        for i, img_tag in enumerate(soup.find_all('img')):
            src = img_tag.get('src')
            alt = img_tag.get('alt')
            
            # 相対URLを絶対URLに変換
            if src and not src.startswith(('http://', 'https://')):
                src = urljoin(url, src)

            base64_image = ""
            if src:
                try:
                    img_response = requests.get(src, timeout=5, auth=auth)
                    img_response.raise_for_status()
                    base64_image = base64.b64encode(img_response.content).decode('utf-8')
                    # 画像のMIMEタイプを付与
                    if img_response.headers.get('Content-Type'):
                        base64_image = f"data:{img_response.headers['Content-Type']};base64,{base64_image}"
                    else:
                        base64_image = f"data:image/png;base64,{base64_image}" # デフォルトでpngとする
                except requests.exceptions.RequestException as img_e:
                    print(f"Warning: Failed to fetch image {src}: {img_e}")
                    base64_image = ""

            images_data.append({
                'id': f'html-img-{i}', # HTML上の出現順序でIDを付与
                'src': src or '',
                'alt': alt or '',
                'status': '設定済み' if alt else '設定なし',
                'base64': base64_image
            })
        
        return {"images": images_data}
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch URL: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An error occurred during HTML analysis: {e}")

# --- Seleniumによる画像情報取得（既存のロジック） --- #
@app.get("/analyze_html")
def analyze_html(url: str, username: str = "", password: str = ""):
    if not url:
        raise HTTPException(status_code=400, detail="URL parameter is required.")
    
    try:
        auth = (username, password) if username and password else None
        response = requests.get(url, timeout=10, auth=auth)
        response.raise_for_status() # HTTPエラーがあれば例外を発生させる
        soup = BeautifulSoup(response.text, 'html.parser')
        
        images_data = []
        for i, img_tag in enumerate(soup.find_all('img')):
            src = img_tag.get('src')
            alt = img_tag.get('alt')
            
            # 相対URLを絶対URLに変換
            if src and not src.startswith(('http://', 'https://')):
                src = urljoin(url, src)

            base64_image = ""
            if src:
                try:
                    img_response = requests.get(src, timeout=5, auth=auth)
                    img_response.raise_for_status()
                    base64_image = base64.b64encode(img_response.content).decode('utf-8')
                    # 画像のMIMEタイプを付与
                    if img_response.headers.get('Content-Type'):
                        base64_image = f"data:{img_response.headers['Content-Type']};base64,{base64_image}"
                    else:
                        base64_image = f"data:image/png;base64,{base64_image}" # デフォルトでpngとする
                except requests.exceptions.RequestException as img_e:
                    print(f"Warning: Failed to fetch image {src}: {img_e}")
                    base64_image = ""

            images_data.append({
                'id': f'html-img-{i}', # HTML上の出現順序でIDを付与
                'src': src or '',
                'alt': alt or '',
                'status': '設定済み' if alt else '設定なし',
                'base64': base64_image
            })
        
        return {"images": images_data}
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch URL: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An error occurred during HTML analysis: {e}")

# --- Seleniumによる画像情報取得（既存のロジック） --- #
def get_image_data_iteratively(driver):
    coordinates = []
    image_elements = driver.find_elements(By.TAG_NAME, "img")
    
    js_to_get_b64 = """
        const img = arguments[0];
        if (!img.complete || typeof img.naturalWidth == 'undefined' || img.naturalWidth == 0) return null;
        try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            return canvas.toDataURL('image/png');
        } catch (e) {
            return null;
        }
    """

    for img_element in image_elements:
        try:
            if not img_element.is_displayed() or img_element.size['width'] == 0 or img_element.size['height'] == 0:
                continue

            b64_data_url = driver.execute_script(js_to_get_b64, img_element)
            if not b64_data_url:
                continue

            location = img_element.location
            size = img_element.size
            coordinates.append({
                'src': img_element.get_attribute("src"),
                'alt': img_element.get_attribute("alt") or "",
                'x': location['x'],
                'y': location['y'],
                'width': size['width'],
                'height': size['height'],
                'base64': b64_data_url
            })
        except Exception:
            continue
            
    return coordinates

async def capture_generator(item: URLItem):
    driver = None
    try:
        def send_progress(progress, step):
            return f"data: {json.dumps({'type': 'progress', 'progress': progress, 'step': step})}\n\n"

        yield send_progress(5, "ブラウザを起動しています...")
        
        chrome_options = Options()
        chrome_options.add_argument("--headless=new")
        chrome_options.add_argument("--no-sandbox")
        chrome_options.add_argument("--disable-dev-shm-usage")
        chrome_options.add_argument("--disable-gpu")
        chrome_options.add_argument("--window-size=1920,1080")
        chrome_options.add_argument("--disable-extensions")
        chrome_options.add_argument("--disable-blink-features=AutomationControlled")
        
        driver = webdriver.Chrome(options=chrome_options)
        
        driver.set_script_timeout(300)

        target_url = item.url
        if item.username and item.password:
            parsed = urlparse(item.url)
            target_url = urlunparse((
                parsed.scheme,
                f"{item.username}:{item.password}@{parsed.netloc}",
                parsed.path, parsed.params, parsed.query, parsed.fragment
            ))
        
        yield send_progress(15, f"{item.url} にアクセス中...")
        try:
            driver.set_page_load_timeout(300)
            driver.get(target_url)
            await asyncio.sleep(5) # ページロード後の追加待機
        except TimeoutException:
            yield send_progress(20, "ページ読み込みがタイムアウトしましたが、処理を続行します...")

        yield send_progress(30, "ページの基本構造（DOM）の読み込みを待っています...")
        WebDriverWait(driver, 60).until(lambda d: d.execute_script("return document.readyState === 'complete'"))
        
        yield send_progress(40, "ページ内の全画像のダウンロード完了を待っています...（最大5分）")
        js_wait_for_images = "return Array.from(document.images).every(img => img.complete);"
        try:
            WebDriverWait(driver, 300).until(lambda d: d.execute_script(js_wait_for_images))
            yield send_progress(50, "全画像のダウンロードが完了しました。")
        except TimeoutException:
            yield send_progress(50, "一部画像の読み込みがタイムアウトしましたが、処理を続行します。")

        # --- 堅牢な分割撮影と結合 ---
        yield send_progress(60, "フルページのスクリーンショットを安全に撮影しています...")
        driver.execute_script("window.scrollTo(0, 0);")
        await asyncio.sleep(2)

        total_height = driver.execute_script("return document.body.scrollHeight")
        viewport_height = driver.execute_script("return window.innerHeight")
        stitched_image = Image.new('RGB', (1920, total_height))
        
        y_offset = 0
        while y_offset < total_height:
            try:
                driver.execute_script(f"window.scrollTo(0, {y_offset});")
                await asyncio.sleep(0.5) # スクロール後の描画安定待機
                screenshot_part = driver.get_screenshot_as_png()
                image_part = Image.open(io.BytesIO(screenshot_part))
                stitched_image.paste(image_part, (0, y_offset))
                y_offset += viewport_height
            except WebDriverException as e:
                print(f"スクリーンショット撮影中にWebDriverExceptionが発生しましたが、処理を続行します: {e}")
                y_offset += viewport_height # エラー箇所をスキップして次に進む
                continue

        yield send_progress(85, "スクリーンショットを結合中...")
        output_buffer = io.BytesIO()
        stitched_image.save(output_buffer, format='PNG')
        screenshot_b64 = base64.b64encode(output_buffer.getvalue()).decode()

        # --- 最終的な画像情報収集 ---
        yield send_progress(95, "最終的な画像情報を収集しています...")
        coordinates = get_image_data_iteratively(driver)
        
        yield send_progress(100, "処理完了！")
        final_data = {
            'screenshot': screenshot_b64,
            'coordinates': coordinates,
        }
        yield f"data: {json.dumps({'type': 'result', 'data': final_data})}\n\n"

    except Exception as e:
        error_message = f"エラーが発生しました: {e}"
        yield f"data: {json.dumps({'type': 'error', 'message': error_message})}\n\n"
        traceback.print_exc()
    finally:
        if driver:
            driver.quit()

@app.get("/capture")
async def stream_capture(request: Request):
    try:
        url = request.query_params.get('url')
        if not url:
            raise HTTPException(status_code=400, detail="URL parameter is required.")
        
        item = URLItem(
            url=url,
            username=request.query_params.get('username', ''),
            password=request.query_params.get('password', '')
        )
        return StreamingResponse(capture_generator(item), media_type="text/event-stream")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid request: {e}")