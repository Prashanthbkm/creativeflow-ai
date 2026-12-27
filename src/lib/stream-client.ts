
export type StreamEvent =
  | {
      type: "start";
      mode: "live";
    }
  | {
      type: "snapshot";
      data: Record<string, unknown>;
    }
  | {
      type: "done";
    }
  | {
      type: "error";
      status?: number;
      error: string;
    };

export async function streamAgent(
  body: FormData,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal
) {
  const response = await fetch("/api/agent/stream", {
    method: "POST",

    body,

    signal,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new Error(
      data?.error || "Unable to start agent streaming."
    );
  }

  if (!response.body) {
    throw new Error("Streaming is unavailable.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let completed = false;

  function processLine(line: string) {
    if (!line.trim()) return;

    const event = JSON.parse(line) as StreamEvent;

    if (event.type === "error") {
      throw new Error(event.error);
    }

    if (event.type === "done") {
      completed = true;
    }

    onEvent(event);
  }

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true,
      });

      const lines = buffer.split("\n");

      buffer = lines.pop() || "";

      for (const line of lines) {
        processLine(line);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      processLine(buffer);
    }

    if (!completed) {
      throw new Error(
        "The agent stream ended unexpectedly."
      );
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
