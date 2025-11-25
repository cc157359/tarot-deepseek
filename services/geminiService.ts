import { DrawnCard, Spread } from "../types";
import { SYSTEM_INSTRUCTION } from "../constants";

export const getTarotReading = async (
  question: string,
  spread: Spread,
  cards: DrawnCard[]
): Promise<string> => {
  // 安全获取 API Key
  const apiKey = typeof process !== 'undefined' && process.env ? process.env.API_KEY : undefined;

  if (!apiKey) {
    throw new Error("灵视之钥缺失。请在 Vercel 环境变量中设置 API_KEY (使用 DeepSeek 的 Key)。");
  }

  const cardDescriptions = cards.map((card, index) => {
    const position = spread.positions[index];
    return `- 位置 ${index + 1} (${position.name} - ${position.description}): ${card.name} (${card.isReversed ? '逆位' : '正位'})`;
  }).join('\n');

  const prompt = `
    用户问题: "${question || "综合运势"}"
    
    牌阵类型: ${spread.name}
    
    抽出的牌:
    ${cardDescriptions}
    
    请根据这些牌为用户进行解读。
  `;

  try {
    // 使用 Fetch 直接调用 DeepSeek API，无需任何 SDK
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat", // DeepSeek 模型
        messages: [
          { role: "system", content: SYSTEM_INSTRUCTION },
          { role: "user", content: prompt },
        ],
        temperature: 0.7, // 保持一定的创造性
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("DeepSeek API Error:", errorData);
      
      if (response.status === 401) {
        throw new Error("灵视之钥无效 (401)。请检查您的 API Key 是否正确。");
      }
      if (response.status === 402) {
        throw new Error("星界能量不足 (402)。您的 DeepSeek 账户余额可能已耗尽。");
      }
      throw new Error(`连接断开 (${response.status})。请稍后再试。`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || "星界迷雾太重，暂时无法看清未来。";

  } catch (error: any) {
    console.error("Connection Error:", error);
    
    // 如果是网络错误（通常在 fetch 阶段抛出）
    if (error.message && (error.message.includes('fetch') || error.message.includes('Network'))) {
        // DeepSeek 在国内通常可以访问，如果这里报错，可能是用户本地断网
        throw new Error("无法连接到先知。请检查您的互联网连接。");
    }
    
    throw error;
  }
};