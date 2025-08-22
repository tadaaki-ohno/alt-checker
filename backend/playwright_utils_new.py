
import base64
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError, Page

def get_image_info_sync(page: Page):
    """Playwrightの同期APIを使用して現在のページから画像情報を取得"""
    try:
        images = page.query_selector_all("img")
        image_info = []
        
        for img_handle in images:
            try:
                src = img_handle.get_attribute("src")
                alt = img_handle.get_attribute("alt") or ""
                
                if src and img_handle.is_visible():
                    box = img_handle.bounding_box()
                    if box:
                        b64_data = img_handle.screenshot(type='png')
                        b64_string = base64.b64encode(b64_data).decode()
                        image_info.append({
                            'src': src,
                            'alt': alt,
                            'x': box['x'],
                            'y': box['y'],
                            'width': box['width'],
                            'height': box['height'],
                            'base64': f"data:image/png;base64,{b64_string}"
                        })
            except Exception:
                continue
        return image_info
    except Exception as e:
        print(f"Playwright(同期)での画像情報取得中にエラーが発生しました: {e}")
        return []

def capture_with_playwright_sync(url: str, username: str = None, password: str = None):
    """
    Playwrightの同期APIを使用してページのスクリーンショットと画像情報を取得する。
    """
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            http_credentials={"username": username, "password": password} if username and password else None,
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        )
        page = context.new_page()

        try:
            page.goto(url, timeout=120000, wait_until='load')
            
            for _ in range(3):
                page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
                page.wait_for_timeout(1000) # 同期APIではwait_for_timeoutを使う

            page.evaluate('window.scrollTo(0, 0)')
            page.wait_for_timeout(500)

            screenshot_bytes = page.screenshot(full_page=True)
            screenshot_b64 = base64.b64encode(screenshot_bytes).decode()
            
            image_info = get_image_info_sync(page)
            
            return screenshot_b64, image_info

        except Exception as e:
            print(f"Playwright(同期)でエラーが発生しました: {e}")
            raise
        finally:
            browser.close()
