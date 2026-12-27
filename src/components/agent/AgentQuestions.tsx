
"use client";

import { useState } from "react";
import { MessageCircleQuestion, Check, X } from "lucide-react";

import type { AgentQuestion, AgentInputRequest, AgentAnswer } from "@fal-ai/client";
export type { AgentQuestion, AgentInputRequest, AgentAnswer };
type Props = {
  request: AgentInputRequest;
  disabled?: boolean;
  onAnswer: (answer: AgentAnswer) => void;
};

export default function AgentQuestions({
  request,
  disabled = false,
  onAnswer,
}: Props) {
  const [selected, setSelected] = useState<
    Record<string, string[]>
  >({});

  const [texts, setTexts] = useState<
    Record<string, string>
  >({});

  function toggleOption(
    question: AgentQuestion,
    optionId: string
  ) {
    setSelected((previous) => {
      const current = previous[question.id] ?? [];

      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : question.multiple
          ? [...current, optionId]
          : [optionId];

      return {
        ...previous,
        [question.id]: next,
      };
    });
  }

  const canSubmit =
    request.kind === "clarification" &&
    request.questions.every(
      (question) =>
        (selected[question.id]?.length ?? 0) > 0 ||
        (question.allow_text &&
          Boolean(texts[question.id]?.trim()))
    );

  function submitAnswers() {
    if (
      request.kind !== "clarification" ||
      !canSubmit ||
      disabled
    ) return;

    onAnswer({
      kind: "answers",
      answers: request.questions.map((question) => ({
        question_id: question.id,
        selected_option_ids:
          selected[question.id] ?? [],
        ...(question.allow_text &&
        texts[question.id]?.trim()
          ? { text: texts[question.id].trim() }
          : {}),
      })),
    });
  }

  if (request.status !== "pending") return null;

  return (
    <section className="mt-4 rounded-2xl border border-violet-500/30 bg-violet-500/5 p-4">
      <div className="mb-3 flex items-center gap-2 text-violet-300">
        <MessageCircleQuestion size={20} />

        <h3 className="font-semibold">
          {request.kind === "approval"
            ? "Approval required"
            : "Let's refine your idea"}
        </h3>
      </div>

      <p className="mb-4 text-sm text-zinc-300">
        {request.prompt}
      </p>

      {request.kind === "clarification" ? (
        <>
          {request.questions.map((question) => (
            <div
              key={question.id}
              className="mb-5 space-y-2"
            >
              <p className="font-medium">
                {question.text}
              </p>

              <p className="text-xs text-zinc-500">
                {question.multiple
                  ? "Select one or more options"
                  : "Select one option"}
              </p>

              {question.options.map((option) => {
                const active = (
                  selected[question.id] ?? []
                ).includes(option.id);

                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() =>
                      toggleOption(question, option.id)
                    }
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-violet-500 bg-violet-500/20"
                        : "border-zinc-700 bg-zinc-900 hover:border-violet-400"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {option.label}
                      </p>

                      {option.description && (
                        <p className="mt-1 text-xs text-zinc-400">
                          {option.description}
                        </p>
                      )}
                    </div>

                    {active && (
                      <Check
                        size={17}
                        className="text-violet-400"
                      />
                    )}
                  </button>
                );
              })}

              {question.allow_text && (
                <textarea
                  value={texts[question.id] ?? ""}
                  disabled={disabled}
                  maxLength={2000}
                  aria-label={question.text}
                  onChange={(event) =>
                    setTexts((previous) => ({
                      ...previous,
                      [question.id]: event.target.value,
                    }))
                  }
                  placeholder="Enter your own answer..."
                  rows={2}
                  className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-sm outline-none focus:border-violet-500"
                />
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={submitAnswers}
            disabled={disabled || !canSubmit}
            className="w-full rounded-xl bg-violet-600 px-4 py-3 font-medium hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Submit answers
          </button>
        </>
      ) : (
        <div className="flex gap-3">
          {request.accepted_answers.includes("approve") && (
            <button
              disabled={disabled}
              onClick={() =>
                onAnswer({
                  kind: "approval",
                  decision: "approve",
                })
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 p-3 disabled:opacity-40"
            >
              <Check size={17} />
              Approve
            </button>
          )}

          {request.accepted_answers.includes("reject") && (
            <button
              disabled={disabled}
              onClick={() =>
                onAnswer({
                  kind: "approval",
                  decision: "reject",
                })
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-700 p-3 disabled:opacity-40"
            >
              <X size={17} />
              Reject
            </button>
          )}
        </div>
      )}
    </section>
  );
}
