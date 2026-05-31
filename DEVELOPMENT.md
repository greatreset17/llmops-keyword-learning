# DEVELOPMENT.md - 開発概要・技術設計書

本ドキュメントは、「LLMOpsキーワード学習Webアプリ」の設計思想、アーキテクチャ、および実装された主要技術ロジックについて体系的にまとめた開発記録です。

---

## 1. プロジェクト概要
書籍『LLMOps ―本番環境における大規模言語モデル運用ガイド』の全10章におよぶ目次データをベースに、選択したキーワードの解説をGemini APIから取得して表示するエンジニア向けの技術学習ダッシュボードです。

**設計方針**:
- ゲーム要素や無駄な装飾を排し、インプットと深い理解に特化した、ドキュメント調で硬派なミニマルUI/UX。
- API制限やネットワーク遅延、セキュリティ漏洩に配慮した「実運用（Production-Ready）に耐えうる設計」。

---

## 2. 技術スタック

| レイヤー | 技術 / ライブラリ | 役割・特徴 |
| :--- | :--- | :--- |
| **フロントエンド** | Next.js 16 (App Router) | Reactベースの高速レンダリングとセキュアなAPIルーティング |
| **言語** | TypeScript | 型定義の厳密化によるメンテナンス性の向上 |
| **スタイリング** | Tailwind CSS | ライト/ダークモード自動対応のGitHub Markdown調ドキュメントスタイル |
| **AI統合** | `@google/genai` | Googleの公式最新SDKを用いた安定したモデル操作 |
| **マークダウン** | `react-markdown` | 生成されたMarkdown文書のリアルタイム構造化パース |
| **アイコン** | `lucide-react` | システム状態や階層を無機質に示すプロフェッショナルアイコン |
| **ホスティング** | Vercel | GitHubリポジトリ連携による、コードプッシュ追従型自動デプロイ |

---

## 3. システムアーキテクチャ

システムはフロントエンド（Client）とバックエンド（Next.js Route Handler）の2層構造で構成され、Gemini APIと疎結合で通信します。

```mermaid
graph TD
    subgraph Client (Browser)
        A[Sidebar Accordion Tree] -->|1. Keyword Click| B(handleSelectKeyword)
        A -->|Keyword Search| Search[Filter & Auto-Expand]
        C[Markdown Viewer] -->|2. Click Related Keyword| D(handleKeywordPopup)
        B -->|Fetch Standard| API[API Route: /api/explain]
        D -->|Fetch Quick| API
        Popup[Quick Definition Modal] <-->|Display Quick Info| D
    end

    subgraph Server (Next.js Route Handler)
        API -->|3. Route Handler| RH[route.ts]
        RH -->|Verify API Key| Env[.env.local]
        RH -->|4. Primary Try: gemini-3.5-flash| G35[Gemini 3.5 Flash]
        G35 -.->|If Error / Rate Limit| G31[Fallback: Gemini 3.1 Flash Lite]
    end
```

---

## 4. 主要機能とコアロジックの解説

### A. 二段階自動フォールバック機能 (バックエンド)
APIの無料枠制限や一時的なシステムダウンを検知し、ユーザー体験を一切損なうことなく別モデルへ切り替える高可用性ロジックです。

- **プライマリモデル**: `gemini-3.5-flash` （優れた推論力と実務解説能力）
- **フォールバックモデル**: `gemini-3.1-flash-lite` （高速かつ制限に強い軽量モデル）

**ロジックフロー**:
```typescript
try {
  // 1. まず Gemini 3.5 Flash で生成を試みる
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash',
    ...
  });
  explanation = response.text;
} catch (error) {
  // 2. エラーを検知した場合、Gemini 3.1 Flash Lite にフォールバックして再実行
  const fallbackResponse = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite',
    ...
  });
  explanation = fallbackResponse.text;
  modelUsed = 'gemini-3.1-flash-lite';
}
```

### B. 関連キーワードの動的ポップアップとディープダイブ (フルスタック)
Markdownで表示されたテキスト内の用語をクリック可能にし、裏側でコンマ数秒で説明文を取得・表示します。

1. **マークダウンリンク化 (API)**:
   通常生成のシステム指示において、関連キーワードを強制的に `[キーワード](#)` のマークダウンリンク形式で出力させます。
2. **リンクレンダリングのフック (フロントエンド)**:
   `react-markdown` の `components` プロパティを活用し、インラインリンクを「非同期APIを叩いて定義をポップアップする React ボタン」へ置き換えます。
3. **ポップアップ専用高速APIモード**:
   API側に `isQuick: true` モードを追加。`temperature: 0.1` で「2文以内（120文字程度）の超簡潔な定義」のみを高速レスポンスします。
4. **ディープダイブ機能**:
   ポップアップの下部に「詳しく学習する」ボタンを配置。クリックすると、そのキーワードを主軸とした本格的な4セクション解説（概要、技術的アプローチ、重要性、関連キーワード）を右ペインに再ロードします。

### C. 目次の再帰的アコーディオンと部分一致検索 (フロントエンド)
提供されたアコーディオン目次構造は、深いネストに柔軟に対応できる再帰的定義を採用しています。
サイドバーの検索窓に文字を入力すると、マッチする末端キーワードを含む全ての親アコーディオンツリーを **自動展開（Auto-Expand）** し、該当するキーワード名をオレンジ色にハイライトします。

---

## 5. セキュリティと環境変数管理

パブリックなリポジトリ公開（GitHub等）において情報漏洩を防ぐため、セキュリティのベストプラクティスを遵守しています。

- **Git除外設定**: `.gitignore` に `.env*` を記述し、APIキーが直接書き込まれた `.env.local` ファイルが絶対にリポジトリにアップロードされないように保護。
- **環境変数の切り分け**: ソースコード上には一切APIキーの生の文字列をハードコードせず、すべて `process.env.GEMINI_API_KEY` を参照。Vercelなどのホスティング環境では、管理画面の「Environment Variables」から安全にキーをインジェクションします。

---

## 6. 検証記録
`npm run build` にて、TypeScriptの厳密な型チェック、ESLintによる構文検査、Next.jsのTurbopackビルドがエラーや警告なしで100%正常完了することを確認済みです。

### ビルド結果詳細:
```
Route (app)
┌ ○ /
├ ○ /_not-found
└ ƒ /api/explain
```
- `/` : 静的ページとして事前ビルド
- `/api/explain` : オンデマンドで処理される動的APIルート
