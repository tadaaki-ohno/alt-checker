import sys
import json
import base64
from playwright.sync_api import sync_playwright

def capture_and_save(url, output_path, username=None, password=None):
    """Playwright(同期)でキャプチャし、結果をJSONファイルに保存する"""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            http_credentials={"username": username, "password": password} if username and password else None,
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        )
        page = context.new_page()
        try:
            # ネットワークがアイドル状態になるまで待つように変更
            page.goto(url, timeout=120000, wait_until='networkidle')
            
            # 待機時間を5秒に延長
            for _ in range(3):
                page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
                page.wait_for_timeout(5000)
            
            page.evaluate('window.scrollTo(0, 0)')
            page.wait_for_timeout(500)

            screenshot_b64 = base64.b64encode(page.screenshot(full_page=True)).decode()

            images = page.query_selector_all("img")
            coordinates = []
            for img_handle in images:
                if img_handle.is_visible():
                    box = img_handle.bounding_box()
                    if box:
                        b64_data = base64.b64encode(img_handle.screenshot(type='png')).decode()
                        coordinates.append({
                            'src': img_handle.get_attribute("src") or '',
                            'alt': img_handle.get_attribute("alt") or '',
                            'x': box['x'], 'y': box['y'],
                            'width': box['width'], 'height': box['height'],
                            'base64': f"data:image/png;base64,{b64_data}"
                        })

            result = {
                'screenshot': screenshot_b64,
                'coordinates': coordinates
            }
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(result, f)

        except Exception as e:
            error_result = {'error': str(e)}
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(error_result, f)
        finally:
            browser.close()

if __name__ == '__main__':
    url_arg = sys.argv[1]
    output_path_arg = sys.argv[2]
    username_arg = sys.argv[3] if len(sys.argv) > 3 else None
    password_arg = sys.argv[4] if len(sys.argv) > 4 else None
    capture_and_save(url_arg, output_path_arg, username_arg, password_arg)