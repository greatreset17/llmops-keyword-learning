import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

export async function POST(request: Request) {
  try {
    const { id, name, isQuick } = await request.json();

    if (!name) {
      return NextResponse.json(
        { error: 'name (keyword) is required.' },
        { status: 400 }
      );
    }

    if (!apiKey) {
      console.error('GEMINI_API_KEY environment variable is not defined.');
      return NextResponse.json(
        {
          error: 'GEMINI_API_KEY is missing on the server. Please check your .env.local configuration.',
        },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // Mode A: Quick popup explanation (2 sentences limit, highly focused)
    if (isQuick) {
      const quickSystemInstruction = `あなたはLLMOpsのテックリードです。
ユーザーから提示された技術キーワードについて、開発者向けに実務レベルで正確かつ極めて簡潔な説明（2文以内、120文字程度）を記述してください。
挨拶、マークダウンの装飾、見出し、楽しさを演出する表現は一切不要です。事実に基づく定義と実務的役割のみを一行で出力してください。`;

      const quickPrompt = `キーワード: ${name}`;
      let explanation = '';
      let modelUsed = 'gemini-3.5-flash';

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: quickPrompt,
          config: {
            systemInstruction: quickSystemInstruction,
            temperature: 0.1, // Even lower temperature for extreme accuracy
          },
        });
        explanation = response.text || '';
      } catch (primaryError: any) {
        console.warn('Quick generation failed on gemini-3.5-flash. Falling back.', primaryError);
        modelUsed = 'gemini-3.1-flash-lite';
        const fallbackResponse = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: quickPrompt,
          config: {
            systemInstruction: quickSystemInstruction,
            temperature: 0.1,
          },
        });
        explanation = fallbackResponse.text || '';
      }

      return NextResponse.json({ explanation: explanation.trim(), modelUsed });
    }

    // Mode B: Standard comprehensive 4-section explanation
    if (!id) {
      return NextResponse.json(
        { error: 'id is required for standard explanation mode.' },
        { status: 400 }
      );
    }

    const systemInstruction = `あなたはLLMOpsおよびAIインフラストラクチャの専門家（テックリード）です。
書籍『LLMOps ―本番環境における大規模言語モデル運用ガイド』を読み解きながら、システム開発に活かそうとしているエンジニアに向けて、実務レベルの正確で簡潔な技術解説を提供してください。
挨拶や結びの言葉、楽しさを演出する表現は一切不要です。事実に基づいた技術的アプローチ、課題、解決策を硬派かつ論理的に記述してください。
Markdownの構造（###, *, などの記号）を正しく使用し、スキャナブル（一目で要点がわかる構成）にしてください。

ユーザーから「章番号とキーワード」が渡されたら、必ず以下の4つのセクションのみで構成して出力してください。
### 1. 概要
### 2. 技術的アプローチ / 基本的な仕組み
### 3. LLMOps・実務の観点における重要性
### 4. 関連する重要なキーワード

※特に「### 4. 関連する重要なキーワード」にリストアップする各重要キーワードは、クリック可能なボタンとしてフックするため、必ず \`[キーワード名](#)\` のマークダウンリンク形式で記述してください。各キーワードの後に簡単な説明文を添えてください。
例：
* [ベクトルデータベース](#) - 高次元ベクトルデータを効率的に保存・検索する専用データベース。
* [チャンキング](#) - 長文テキストを適切な意味的単位に分割するプロセス。`;

    const userPrompt = `章番号/ID: ${id}\nキーワード: ${name}`;

    let explanation = '';
    let modelUsed = 'gemini-3.5-flash';

    try {
      console.log(`Attempting generation with primary model (gemini-3.5-flash) for: ${name}`);
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: userPrompt,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2,
        },
      });
      explanation = response.text || '';
    } catch (primaryError: any) {
      console.warn(
        'Primary model (gemini-3.5-flash) failed or hit limits. Falling back to gemini-3.1-flash-lite.',
        primaryError
      );

      modelUsed = 'gemini-3.1-flash-lite';
      const fallbackResponse = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: userPrompt,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2,
        },
      });
      explanation = fallbackResponse.text || '';
    }

    return NextResponse.json({ explanation, modelUsed });
  } catch (error: any) {
    console.error('Error during explanation generation:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
