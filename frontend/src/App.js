import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import DOMPurify from 'dompurify';
import './App.css';

function App() {
  const [url, setUrl] = useState('');
  const [captureData, setCaptureData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingStep, setLoadingStep] = useState('');
  const [activeTab, setActiveTab] = useState('layout');
  const [basicAuth, setBasicAuth] = useState({ username: '', password: '' });

  // 状態管理をuseRefベースに変更
  const hoveredImageIdRef = useRef(null);
  const altDisplayDataRef = useRef(null);
  const stableTimeoutRef = useRef(null);
  const isHoveringRef = useRef(false);
  const [forceUpdate, setForceUpdate] = useState(0); // 強制再レンダリング用

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleImageHover = useCallback((imageData, isEntering) => {
    try {
      if (isEntering) {
        if (hoveredImageIdRef.current === imageData?.id) return;
        
        // 既存のタイマーをクリア
        if (stableTimeoutRef.current) {
          clearTimeout(stableTimeoutRef.current);
          stableTimeoutRef.current = null;
        }
        
        isHoveringRef.current = true;
        hoveredImageIdRef.current = imageData?.id;
        altDisplayDataRef.current = imageData;
        
        // 次のフレームで強制再レンダリング
        requestAnimationFrame(() => {
          setForceUpdate(prev => prev + 1);
        });
      } else {
        // 既存のタイマーをクリア
        if (stableTimeoutRef.current) {
          clearTimeout(stableTimeoutRef.current);
          stableTimeoutRef.current = null;
        }
        
        isHoveringRef.current = false;
        
        // 遅延を入れてから状態をクリア
        stableTimeoutRef.current = setTimeout(() => {
          if (!isHoveringRef.current) {
            hoveredImageIdRef.current = null;
            altDisplayDataRef.current = null;
            
            // 次のフレームで強制再レンダリング
            requestAnimationFrame(() => {
              setForceUpdate(prev => prev + 1);
            });
          }
        }, 100); // 遅延を100msに増加
      }
    } catch (error) {
      console.error('handleImageHover error:', error);
      // エラーが発生した場合は状態をリセット
      hoveredImageIdRef.current = null;
      altDisplayDataRef.current = null;
      isHoveringRef.current = false;
      
      // 次のフレームで強制再レンダリング
      requestAnimationFrame(() => {
        setForceUpdate(prev => prev + 1);
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (stableTimeoutRef.current) {
        clearTimeout(stableTimeoutRef.current);
        stableTimeoutRef.current = null;
      }
      // コンポーネントのアンマウント時に状態をリセット
      hoveredImageIdRef.current = null;
      altDisplayDataRef.current = null;
      isHoveringRef.current = false;
    };
  }, []);

  const handleAnalyze = () => {
    if (!url) return;

    setLoading(true);
    setCaptureData(null);
    setLoadingProgress(0);
    setLoadingStep('接続を準備しています...');

    const requestBody = { url, username: basicAuth.username, password: basicAuth.password };
    
    const eventSource = new EventSource(`http://localhost:8000/capture?` + new URLSearchParams(requestBody));

    eventSource.onmessage = (event) => {
      const eventData = JSON.parse(event.data);

      if (eventData.type === 'progress') {
        setLoadingProgress(eventData.progress);
        setLoadingStep(eventData.step);
      } else if (eventData.type === 'result') {
        setCaptureData(eventData.data);
        setLoading(false);
        eventSource.close();
      } else if (eventData.type === 'error') {
        setLoadingStep(`エラー: ${eventData.message}`);
        setLoading(false);
        eventSource.close();
      }
    };

    eventSource.onerror = (err) => {
      console.error("EventSource failed:", err);
      setLoadingStep('サーバーとの接続に失敗しました。バックエンドが起動しているか確認してください。');
      setLoading(false);
      eventSource.close();
    };
  };

  const getSortedCoordinates = useMemo(() => {
    if (!captureData?.coordinates) return [];
    
    // 基本的なデータの重複チェック（座標ベース）
    const uniqueCoordinates = [];
    const seen = new Set();
    
    captureData.coordinates.forEach((coord, originalIndex) => {
      // 座標の許容誤差を含むキー生成
      const tolerance = 5; // 5pxの許容誤差
      const roundedX = Math.round(coord.x / tolerance) * tolerance;
      const roundedY = Math.round(coord.y / tolerance) * tolerance;
      const key = `${coord.src}-${roundedX}-${roundedY}`;
      
      if (!seen.has(key)) {
        seen.add(key);
        uniqueCoordinates.push({
          ...coord,
          id: `img-${originalIndex}`,
          area: coord.width * coord.height,
          originalIndex
        });
      }
    });
    
    console.log(`元のデータ数: ${captureData.coordinates.length}`);
    console.log(`重複除去後のデータ数: ${uniqueCoordinates.length}`);
    
    return uniqueCoordinates.sort((a, b) => a.y - b.y);
  }, [captureData]);

  const ListViewComponent = () => (
    <main className={isMobile ? 'mobile-table' : ''}>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>レイアウト番号</th>
              <th>画像プレビュー</th>
              <th>alt属性</th>
              <th>ステータス</th>
              <th className={isMobile ? 'mobile-hide' : ''}>画像URL</th>
            </tr>
          </thead>
          <tbody>
            {getSortedCoordinates.map((image, index) => {
              const status = image.alt ? '設定済み' : '設定なし';
              return (
                <tr key={image.id}>
                  <td style={{ 
                    fontSize: isMobile ? '14px' : '18px', 
                    fontWeight: 'bold',
                    color: status === '設定済み' ? '#4CAF50' : '#F44336'
                  }}>
                    #{index + 1}
                  </td>
                  <td style={{fontSize: isMobile ? '12px' : '14px'}}>
                    {image.base64 && image.base64.startsWith('data:image') ? 
                      <img src={image.base64} alt="プレビュー" style={{width: isMobile ? '60px' : '100px', height: 'auto', border: '1px solid #ddd'}} loading="lazy" /> : 
                      'プレビューなし'
                    }
                  </td>
                  <td style={{fontSize: isMobile ? '12px' : '14px'}}>
                    {DOMPurify.sanitize(image.alt || '')}
                  </td>
                  <td style={{
                    color: status === '設定済み' ? 'green' : 'red',
                    fontWeight: 'bold',
                    fontSize: isMobile ? '12px' : '14px'
                  }}>
                    {status}
                  </td>
                  <td className={`url-cell ${isMobile ? 'mobile-hide' : ''}`} style={{ backgroundColor: 'inherit' }}>
                    <a href={DOMPurify.sanitize(image.src)} target="_blank" rel="noopener noreferrer">
                      {DOMPurify.sanitize(image.src)}
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );

  const LayoutViewComponent = () => {
    const [imageLoaded, setImageLoaded] = useState(false);
    const [containerDimensions, setContainerDimensions] = useState({ width: 1200, height: 800 });

    const handleImageLoad = useCallback((event) => {
      const img = event.target;
      setContainerDimensions({
        width: img.naturalWidth,
        height: img.naturalHeight
      });
      setImageLoaded(true);
    }, []);

    if (!captureData?.screenshot) return <div>キャプチャデータを読み込み中...</div>;

    return (
      <div className="layout-view">
        <h2>レイアウト表示</h2>
        
        {/* 色分け説明をここに移動 */}
        <div style={{ 
          marginBottom: '20px', 
          display: 'flex', 
          gap: isMobile ? '10px' : '20px',
          flexDirection: isMobile ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ 
              width: '20px', 
              height: '20px', 
              backgroundColor: '#4CAF50', 
              marginRight: '8px' 
            }}></div>
            ALT設定済み
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ 
              width: '20px', 
              height: '20px', 
              backgroundColor: '#F44336', 
              marginRight: '8px' 
            }}></div>
            ALT未設定
          </div>
        </div>
        
        <div style={{ 
          marginBottom: '20px', 
          padding: isMobile ? '15px' : '20px',
          backgroundColor: '#4CAF50',
          color: 'white',
          borderRadius: '8px',
          fontSize: isMobile ? '16px' : '20px',
          fontWeight: 'bold',
          textAlign: 'center',
          boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
        }}>
          番号に{isMobile ? 'タップ' : 'カーソルをあわせる'}と上部に詳細なAlt情報が表示されます
        </div>

        <div className="screenshot-container" style={{ 
          position: 'relative', 
          display: 'inline-block',
          border: '2px solid #ddd',
          borderRadius: '8px',
          overflow: 'visible'
        }}>
          <img 
            src={`data:image/png;base64,${captureData.screenshot}`}
            alt="ページスクリーンショット"
            style={{ 
              width: '100%', 
              maxWidth: isMobile ? '100vw' : '1400px',
              height: 'auto',
              minHeight: isMobile ? '300px' : '600px',
              display: 'block'
            }}
            onLoad={handleImageLoad}
          />
          
          {imageLoaded && getSortedCoordinates.map((coord, index) => {
            const hasAlt = coord.alt && coord.alt.trim();
            const scaleFactor = isMobile ? 0.7 : 1;
            
            const imageData = {
              id: coord.id,
              index: index + 1,
              alt: coord.alt,
              filename: coord.src?.split('/').pop() || 'unknown',
              image_url: coord.src,
              width: coord.width,
              height: coord.height,
              x: coord.x,
              y: coord.y,
              area: coord.area,
              isDuplicate: false, // 重複データの判定は削除
              duplicateCount: 0, // 重複データの判定は削除
              isFooter: false // フッター要素の判定は削除
            };
            
            return (
              <div key={coord.id}>
                <div
                  style={{
                    position: 'absolute',
                    left: `${(coord.x / containerDimensions.width) * 100}%`,
                    top: `${(coord.y / containerDimensions.height) * 100}%`,
                    width: `${(coord.width / containerDimensions.width) * 100}%`,
                    height: `${(coord.height / containerDimensions.height) * 100}%`,
                    border: `${Math.max(2, 3 * scaleFactor)}px solid ${hasAlt ? '#4CAF50' : '#F44336'}`,
                    backgroundColor: `rgba(${hasAlt ? '76,175,80' : '244,67,54'}, 0.2)`,
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                    pointerEvents: 'none',
                    zIndex: 100 + index
                  }}
                />
                <div 
                  style={{
                    position: 'absolute',
                    left: `${(coord.x / containerDimensions.width) * 100}%`,
                    top: `${(coord.y / containerDimensions.height) * 100}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: hasAlt ? '#4CAF50' : '#F44336',
                    color: 'white',
                    padding: `${8 * scaleFactor}px ${12 * scaleFactor}px`,
                    fontSize: `${16 * scaleFactor}px`,
                    fontWeight: 'bold',
                    borderRadius: `${8 * scaleFactor}px`,
                    zIndex: 4000,
                    boxShadow: '0 3px 6px rgba(0,0,0,0.4)',
                    cursor: 'pointer',
                    pointerEvents: 'auto',
                    border: `${3 * scaleFactor}px solid white`,
                    minWidth: `${45 * scaleFactor}px`,
                    textAlign: 'center',
                    userSelect: 'none'
                  }}
                  title={hasAlt ? 'ALT設定済み' : 'ALT未設定'}
                  // 基本的なホバー機能を復活 - 段階的なデバッグ用
                  onMouseEnter={(e) => {
                    e.stopPropagation();
                    handleImageHover(imageData, true);
                  }}
                  onMouseLeave={(e) => {
                    e.stopPropagation();
                    handleImageHover(imageData, false);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isMobile) {
                      if (hoveredImageIdRef.current === imageData.id) {
                        hoveredImageIdRef.current = null;
                        altDisplayDataRef.current = null;
                        requestAnimationFrame(() => {
                          setForceUpdate(prev => prev + 1);
                        });
                      } else {
                        hoveredImageIdRef.current = imageData.id;
                        altDisplayDataRef.current = imageData;
                        requestAnimationFrame(() => {
                          setForceUpdate(prev => prev + 1);
                        });
                      }
                    }
                  }}
                >
                  {`#${index + 1}`}
                </div>
              </div>
            );
          })}
        </div>
        
      </div>
    );
  };

  return (
    <div className="App">
      {/* 条件付きレンダリングをより安全に */}
      {altDisplayDataRef.current && (
        <div 
          key={`alt-display-${forceUpdate}`}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(0,0,0,0.95)',
            color: 'white',
            padding: isMobile ? '12px 16px' : '16px 24px',
            borderBottom: '3px solid #4CAF50',
            boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
            backdropFilter: 'blur(8px)',
            minHeight: '60px',
            display: 'flex',
            alignItems: 'center',
            transition: 'all 0.3s ease'
          }}
        >
          <div style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
            flexWrap: 'wrap',
            width: '100%'
          }}>
            <div style={{ 
              fontWeight: 'bold', 
              fontSize: isMobile ? '16px' : '20px',
              color: '#FFD700',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              🖼️ 画像 #{altDisplayDataRef.current.index}
              <span style={{
                backgroundColor: altDisplayDataRef.current.alt ? '#4CAF50' : '#F44336',
                color: 'white',
                padding: '2px 8px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: 'normal'
              }}>
                {altDisplayDataRef.current.alt ? 'ALT設定済み' : 'ALT未設定'}
              </span>
            </div>
            
            <div style={{ flex: 1, minWidth: '200px' }}>
              <div style={{ 
                fontSize: isMobile ? '12px' : '14px',
                color: '#B8B8B8',
                marginBottom: '4px'
              }}>
                ALT属性:
              </div>
              <div style={{ 
                color: altDisplayDataRef.current.alt ? '#90EE90' : '#FFB6C1',
                fontSize: isMobile ? '14px' : '16px',
                fontWeight: 'bold',
                maxHeight: '60px',
                overflowY: 'auto',
                backgroundColor: 'rgba(255,255,255,0.1)',
                padding: '6px 10px',
                borderRadius: '4px'
              }}>
                {DOMPurify.sanitize(altDisplayDataRef.current.alt || '❌ ALT属性が設定されていません')}
              </div>
            </div>
            
            <div style={{ 
              fontSize: isMobile ? '11px' : '13px', 
              color: '#AAA',
              display: 'flex',
              gap: '15px',
              flexWrap: 'wrap'
            }}>
              <span>📏 {altDisplayDataRef.current.width}×{altDisplayDataRef.current.height}px</span>
              <span>📍 ({altDisplayDataRef.current.x}, {altDisplayDataRef.current.y})</span>
              <span>📊 {altDisplayDataRef.current.area?.toLocaleString()}px²</span>
              <span>📄 {altDisplayDataRef.current.filename}</span>
            </div>
          </div>
        </div>
      )}

      {!altDisplayDataRef.current && (
        <div 
          key={`alt-placeholder-${forceUpdate}`}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(0,0,0,0.7)',
            color: 'white',
            padding: isMobile ? '12px 16px' : '16px 24px',
            borderBottom: '2px solid #333',
            boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
            minHeight: '60px',
            display: 'flex',
            alignItems: 'center',
            transition: 'all 0.3s ease'
          }}
        >
          <div style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
            flexWrap: 'wrap',
            width: '100%'
          }}>
            <div style={{
              fontSize: isMobile ? '14px' : '16px',
              color: '#AAA',
              textAlign: 'center',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px'
            }}>
              <span>🎯</span>
              <span>画像番号に{isMobile ? 'タップ' : 'カーソルをあわせる'}と詳細情報が表示されます</span>
            </div>
          </div>
        </div>
      )}

      <header className="App-header" style={{ paddingTop: '80px' }}>
        <h1 style={{fontSize: isMobile ? '24px' : '32px'}}>ALTチェックツール</h1>
        
        {/* 入力セクション - 常に表示 */}
        <div className="input-section">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            style={{ 
              width: isMobile ? '100%' : '400px', 
              padding: '8px', 
              marginRight: isMobile ? '0' : '10px',
              marginBottom: isMobile ? '10px' : '0'
            }}
          />
          <button 
            onClick={handleAnalyze} 
            disabled={loading}
            style={{
              width: isMobile ? '100%' : 'auto',
              padding: '10px 20px'
            }}
          >
            {loading ? '分析中...' : 'チェック'}
          </button>
          
          <div style={{ 
            marginTop: '15px', 
            fontSize: isMobile ? '12px' : '14px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}>
            <div style={{ marginBottom: '5px' }}>
              <span style={{ color: '#ccc' }}>ベーシック認証（必要な場合のみ入力）:</span>
            </div>
            <div style={{
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              gap: isMobile ? '5px' : '10px',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <input
                type="text"
                placeholder="ユーザー名"
                value={basicAuth.username}
                onChange={(e) => setBasicAuth({...basicAuth, username: e.target.value})}
                style={{ 
                  width: isMobile ? '200px' : '150px', 
                  padding: '6px'
                }}
              />
              <input
                type="password"
                placeholder="パスワード"
                value={basicAuth.password}
                onChange={(e) => setBasicAuth({...basicAuth, password: e.target.value})}
                style={{ 
                  width: isMobile ? '200px' : '150px', 
                  padding: '6px'
                }}
              />
            </div>
          </div>

          {/* ローディング表示 */}
          {loading && (
            <div style={{ 
              marginTop: '20px', 
              width: '100%',
              maxWidth: '600px',
              margin: '20px auto 0 auto',
              backgroundColor: 'rgba(0,0,0,0.1)',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.2)'
            }}>
              <div style={{ 
                marginBottom: '15px', 
                fontSize: isMobile ? '16px' : '18px', 
                color: '#333',
                fontWeight: 'bold',
                textAlign: 'center'
              }}>
                🔄 処理中...
              </div>
              
              <div style={{ 
                marginBottom: '12px', 
                fontSize: isMobile ? '14px' : '16px', 
                color: '#666',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                marginBottom: '15px'
              }}>
                <span style={{ textAlign: 'center' }}>{loadingStep}</span>
              </div>
              
              <div style={{
                width: '100%',
                height: '16px',
                backgroundColor: '#e0e0e0',
                borderRadius: '8px',
                overflow: 'hidden',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.1)'
              }}>
                <div style={{
                  width: `${loadingProgress}%`,
                  height: '100%',
                  backgroundColor: loadingProgress < 30 ? '#ff9800' : 
                                 loadingProgress < 70 ? '#2196F3' : '#4CAF50',
                  transition: 'width 0.6s ease, background-color 0.3s ease',
                  borderRadius: '8px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                  position: 'relative'
                }}>
                  {loadingProgress > 10 && (
                    <div style={{
                      position: 'absolute',
                      right: '8px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '4px',
                      height: '4px',
                      backgroundColor: 'rgba(255,255,255,0.8)',
                      borderRadius: '50%',
                      animation: 'pulse 1.5s infinite'
                    }} />
                  )}
                </div>
              </div>
              
              <div style={{
                marginTop: '12px',
                fontSize: isMobile ? '12px' : '14px',
                color: '#888',
                textAlign: 'center',
                fontStyle: 'italic'
              }}>
                {loadingProgress < 30 ? '🔄 初期化中...' :
                 loadingProgress < 70 ? '📡 データ取得中...' :
                 '✨ 最終処理中...'}
              </div>
            </div>
          )}
        </div>

        {/* キャプチャデータ表示 - データがある場合のみ表示 */}
        {captureData && (
          <div className="tab-section" style={{ marginTop: '20px' }}>
            <div className="tab-buttons">
              <button 
                className={activeTab === 'layout' ? 'active-tab' : 'tab'}
                onClick={() => setActiveTab('layout')}
                style={{fontSize: isMobile ? '14px' : '16px'}}
              >
                🖼️ レイアウト表示
              </button>
              <button 
                className={activeTab === 'list' ? 'active-tab' : 'tab'}
                onClick={() => setActiveTab('list')}
                style={{fontSize: isMobile ? '14px' : '16px'}}
              >
                📋 リスト表示
              </button>
            </div>

            <div className="tab-content">
              {activeTab === 'layout' ? <LayoutViewComponent /> : <ListViewComponent />}
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

export default App;
