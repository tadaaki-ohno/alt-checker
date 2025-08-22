import asyncio
import base64
from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeoutError, Page

async def get_image_coordinates_playwright(page: Page):
    """Playwrightを使用して現在のページから画像座標を取得"""
    try:
        images = await page.query_selector_all("img")
        coordinates = []
        
        for img_handle in images:
            try:
                src = await img_handle.get_attribute("src")
                alt = await img_handle.get_attribute("alt") or ""
                
                if src and await img_handle.is_visible():
                    box = await img_handle.bounding_box()
                    if box:
                        coordinates.append({
                            'src': src,
                            'alt': alt,
                            'x': box['x'],
                            'y': box['y'],
                            'width': box['width'],
                            'height': box['height']
                        })
            except Exception:
                continue
        
        return coordinates
        
    except Exception as e:
        print(f"Playwrightでの画像座標取得中にエラーが発生しました: {e}")
        return []

async def get_capture_and_coordinates(url: str, username: str = None, password: str = None):
    """
    Playwrightを使用してページのスクリーンショットと画像座標を取得する。
    ベーシック認証に対応。
    """
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            http_credentials={
                "username": username,
                "password": password
            } if username and password else None,
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        )
        page = await context.new_page()

        try:
            print(f"Playwright: {url} にアクセス中...")
            await page.goto(url, timeout=60000, wait_until='networkidle')

            print("Playwright: ページをスクロールして遅延読み込み画像を検出中...")
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await page.wait_for_timeout(3000)
            await page.evaluate("window.scrollTo(0, 0)")
            await page.wait_for_timeout(1000)

            print("Playwright: スクリーンショットと座標を取得中...")
            screenshot_bytes = await page.screenshot(full_page=True)
            screenshot_b64 = base64.b64encode(screenshot_bytes).decode()
            
            coordinates = await get_image_coordinates_playwright(page)
            
            print(f"Playwright: スクリーンショット取得完了。{len(coordinates)}個の画像を検出。")
            
            return screenshot_b64, coordinates

        except PlaywrightTimeoutError as e:
            print(f"エラー: {url}へのアクセスがタイムアウトしました。詳細: {e}")
            raise
        except Exception as e:
            print(f"Playwrightで予期せぬエラーが発生しました: {e}")
            raise
        finally:
            await browser.close()

async def get_dynamic_html_with_progress(url: str, username: str = None, password: str = None, progress_callback=None):
    """
    Playwrightを使用してページの動的HTMLを取得し、進捗をコールバック経由で通知する。
    ベーシック認証に対応。
    """
    async with async_playwright() as p:
        if progress_callback:
            await progress_callback("ブラウザを起動中...")
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            http_credentials={
                "username": username,
                "password": password
            } if username and password else None
        )
        page = await context.new_page()

        try:
            if progress_callback:
                await progress_callback(f'{url} にアクセス中...')
            await page.goto(url, timeout=30000, wait_until='domcontentloaded')

            if progress_callback:
                await progress_callback("動的コンテンツの読み込みを待機中...")
            
            for i in range(5):
                await page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
                await asyncio.sleep(1)
                if progress_callback:
                    await progress_callback(f"スクロール中 ({i+1}/5)... lazy load要素を待っています")

            if progress_callback:
                await progress_callback("ページのHTMLとスクリーンショットを取得中...")
            
            html_content = await page.content()
            screenshot_bytes = await page.screenshot(full_page=True)
            
            if progress_callback:
                await progress_callback("データ取得完了")
                
            return html_content, screenshot_bytes

        except PlaywrightTimeoutError:
            if progress_callback:
                await progress_callback("エラー: タイムアウトしました。ページが完全に読み込まれなかった可能性があります。")
            raise
        except Exception as e:
            if progress_callback:
                await progress_callback(f"エラーが発生しました: {str(e)}")
            raise
        finally:
            await browser.close()