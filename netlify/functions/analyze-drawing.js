export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const { childName, childAge, drawingTitle, imageData } = await req.json();

    if (!imageData) {
      return new Response(JSON.stringify({ error: "이미지 데이터가 없습니다." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const prompt = `
너는 유아/아동 그림을 따뜻하고 교육적인 관점에서 설명하는 도우미야.
의학적 진단이나 병리적 단정은 하지 말고, 관찰 가능한 요소를 중심으로 설명해.
반드시 JSON만 반환해.

조건:
- 한국어로 작성
- 너무 단정하지 말고 "보입니다", "느껴집니다", "드러납니다" 같은 표현 사용
- 아이를 평가하거나 낙인찍지 말 것
- 부모가 바로 참고할 수 있게 부드럽고 실용적으로 쓸 것

출력 JSON 형식:
{
  "description": "그림에 대한 구체적인 설명",
  "emotion": "색, 형태, 배치, 반복 요소 등을 바탕으로 한 감정/표현 해석",
  "parentComment": "부모가 아이와 대화할 때 쓸 수 있는 따뜻한 코멘트"
}

참고 정보:
- 아이 이름: ${childName || "미입력"}
- 아이 나이: ${childAge || "미입력"}
- 그림 제목/상황: ${drawingTitle || "미입력"}
`;

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text: "You are a careful children's drawing analysis assistant. Return only valid JSON."
              }
            ]
          },
          {
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              {
                type: "input_image",
                image_url: imageData
              }
            ]
          }
        ],
        text: {
          format: {
            type: "json_schema",
            name: "drawing_analysis",
            schema: {
              type: "object",
              additionalProperties: false,
              properties: {
                description: { type: "string" },
                emotion: { type: "string" },
                parentComment: { type: "string" }
              },
              required: ["description", "emotion", "parentComment"]
            }
          }
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return new Response(JSON.stringify({
        error: data.error?.message || "OpenAI 호출 실패"
      }), {
        status: response.status,
        headers: { "Content-Type": "application/json" }
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(data.output_text);
    } catch (e) {
      return new Response(JSON.stringify({
        error: "AI 응답을 해석하지 못했습니다."
      }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: error.message || "서버 오류"
    }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};