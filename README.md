# Driftvale — 漂う谷の開拓譚

オリジナルの一人称3Dボクセル・サバイバル／建築ゲーム。開発版 v0.1.0。

## 起動

### ブラウザで遊ぶ（依存なし版）

`Driftvale.html` はアセット・ライブラリ不要の単一HTML版（WebGL 2）。PCブラウザで開くか、静的ホスティングに置いてSafari等からアクセスしてください。iPadのファイルアプリのプレビューはJavaScriptやIndexedDBが動作しない場合があるので、HTTP(S)での公開を推奨します。保存は同一オリジンのIndexedDBに依存します。

`offline/` は、同じWebGL 2版を複数ファイルの静的サイトとして出力したものです。静的ホスティングの公開ディレクトリにできます。PCにPythonがあるなら `python -m http.server 8000 --directory offline` で確認できます。

### TypeScript + Three.js + Vite 本体

Node.js 22を推奨します。

```sh
npm install
npm run dev
npm run build
npm run preview
```

`npm run build` の出力は `dist/`。公開時にプレイヤー側のインストールは不要です。`npm test` はロジックテスト、`npm run standalone` は依存なし単一HTMLの再生成です。通常版はThree.jsで描画し、Three.jsの読み込みが失敗した場合はWebGL 2描画に切り替えます。オフライン版は最初からWebGL 2描画を使用します。

## 操作

| キー | 動作 |
|---|---|
| WASD | 移動 |
| 矢印キー | 視点回転（iPadでポインターロックなしでも使用可） |
| Space | ジャンプ・泳ぐ・クリエイティブ上昇 |
| C | 泳いで下降・クリエイティブ下降 |
| Shift | ダッシュ |
| F | 掘る・攻撃（F長押しで連続採掘） |
| 画面タップ / 左クリック | 攻撃（中央照準） |
| 画面 / 左ボタンを長押し | 採掘（250msから、離すと停止） |
| G / 右クリック | 置く・食べる・仕掛けを使う |
| 1〜9 / ホイール | ホットバー選択 |
| E | 持ち物 |
| Esc / P | 一時停止 |

トラックパッド／マウスで画面ドラッグ、または指でスワイプすると視点を回せます。タッチボタンは設定から切り替え可能。画面左上に最寄りの集落のX/Z座標と距離を表示します。サバイバルで木を集め、持ち物の2×2マスで板を作り、板4枚で調律台を作成。設置した調律台をGまたは右クリックで使うと3×3クラフトが開きます。素材はクリック／タップで持ち上げて配置、右クリックまたは1個置きモードで分割。レシピ帳で素材を並べる補助も利用できます。

## 構成

- `src/main.ts`: プレイヤー、採掘・建築、生命、天候、昼夜、画面制御
- `src/terrain.ts`, `src/generator.ts`, `src/world.worker.ts`: シード地形、構造物、並列生成
- `src/world.ts`: チャンクの管理、編集差分、液体伝播、ワーカーキュー
- `src/mesh.ts`: グリーディメッシング、面カリング、簡易遠景LOD、部分形状
- `src/three-renderer.ts`, `src/render.ts`: Three.js描画・WebGL 2描画
- `src/blocks.ts`, `src/atlas.ts`: 121種類のアイテム定義、16x16生成テクスチャアトラス
- `src/craft.ts`, `src/data/recipes.json`: インベントリ、2x2/3x3クラフト、111レシピ
- `src/mobs.ts`: 友好4・敵5・ボス1種の状態機械AI
- `src/storage.ts`: ワールドとチャンク変更差分のIndexedDB保存
- `src/input.ts`, `src/audio.ts`: キーボード・タッチ入力、合成効果音
- `scripts/`: 再生成およびテストスクリプト

## 検証結果・制約

- ロジックテスト合格: 地形の再現性、負座標、6バイオーム、111レシピ、スタック上限、単一・隣接ブロックの面数、LODインデックス整合性。
- 描画をモック化したブラウザで、ワールド開始、キーボード入力、インベントリ表示を確認。ワーカー利用不可時の主スレッド逐次生成フォールバックも確認。
- テスト環境はnpmのネットワークアクセス、ブラウザのWebGL、通常のHTTPナビゲーションが制限されていたため、Three.jsを含むVite本番ビルド、実際の3D画面、IndexedDBによる保存/ロードのブラウザ統合テスト、iPad実機、60fpsの実測は未確認。
- 地形の高さは64ブロック。水平は動的チャンクで拡張します。遠景LODは2ブロック単位の簡略化。液体伝播は有限距離の簡易モデル、扉・はしご・回路・ボス戦・照明は初期実装です。松明の明るさはプレイヤー近傍での簡易照明で、全世界への光伝播ではありません。
- Renderの公開サイト: https://driftvale.onrender.com/

## Render公開設定

`render.yaml` はRender Static Site向けのBlueprintです。GitHubの `main` ブランチからビルドし、`dist/` を公開します。環境はNode.js 22.16.0、Build Commandは `npm install --no-audit --no-fund && npm test && npm run build` です。

Web Serviceとして公開する場合も、同じBuild Commandと `npm start`（PORT環境変数を使う依存なしHTTPサーバー）で起動できます。ブラウザ側のゲーム動作にはサーバー側のデータベースは不要です。ゲームのセーブは公開サイトのオリジンに対応するブラウザ内に保存されます。

RenderではmainのTypeScript型検査・Viteビルドを実行します。配布済み単体HTMLを最新ソースから再生成するには `npm run standalone` を実行してください。ロジックテストの合格は、実機の3D描画・60fps・iPad互換性を保証するものではありません。
