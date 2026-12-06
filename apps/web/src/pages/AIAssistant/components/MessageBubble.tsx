import React, { useEffect, useState } from "react";
import { User, Robot, WarningCircle, Check, X } from "@phosphor-icons/react";
import { OpenAiService } from "../../../services/OpenAIService";
import AssistantReminder from "../../../components/AI/AssistantReminder";
import AssistantOpeningPlan from "../../../components/AI/AssistantOpeningPlan";

interface MessageBubbleProps {
    message: Message;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
    const [displayedContent, setDisplayedContent] = useState("");
    const isUser = message.role === "user";
    const isStreaming = message.metadata?.isStreaming || false;

    useEffect(() => {
        if (isStreaming) {
            setDisplayedContent(message.content);
        } else {
            setDisplayedContent(message.content);
        }
    }, [message.content, isStreaming]);

    // Une demande qui modifie une ration n'est appliquée qu'après un « Confirmer » explicite.
    const metadata = message.metadata as
        | { aiResponse?: AIResponse; prompt?: string }
        | undefined;
    const awaitsConfirmation =
        !isUser &&
        metadata?.aiResponse?.status === "needs_confirmation" &&
        !!metadata?.prompt;
    const [decision, setDecision] = useState<
        "pending" | "sending" | "done" | "cancelled" | "failed"
    >("pending");
    const [outcome, setOutcome] = useState<string | null>(null);
    const [confirmedResult, setConfirmedResult] = useState<unknown>(null);

    const confirm = async () => {
        if (!metadata?.prompt) return;
        setDecision("sending");
        try {
            const response = await OpenAiService.getInstance().sendPromptApi(
                metadata.prompt,
                { confirmed: true },
            );
            setOutcome(
                response.conversationResponse ||
                    response.message ||
                    "C'est enregistré.",
            );
            setConfirmedResult(response.result ?? null);
            setDecision("done");
        } catch (error) {
            setOutcome(
                error instanceof Error && error.name === "ServerMessage"
                    ? error.message
                    : "La modification n'a pas pu être enregistrée.",
            );
            setDecision("failed");
        }
    };

    const bubbleClasses = isUser
        ? "bg-primary text-white ml-auto rounded-2xl rounded-br-sm"
        : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white mr-auto rounded-2xl rounded-bl-sm";

    const alignmentClasses = isUser ? "flex-row-reverse" : "flex-row";

    return (
        <div className={`flex gap-3 mb-4 items-start ${alignmentClasses}`}>
            <div
                className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    isUser
                        ? "bg-primary text-white"
                        : "bg-gray-300 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                }`}
            >
                {isUser ? <User size={16} /> : <Robot size={16} />}
            </div>

            <div className={`max-w-[80%] ${bubbleClasses} px-4 py-3 shadow-sm`}>
                <div className="text-base leading-relaxed whitespace-pre-wrap break-words">
                    {displayedContent}
                    {isStreaming && (
                        <span className="inline-block w-2 h-4 ml-1 bg-current animate-pulse" />
                    )}
                </div>

                {!isUser && (
                    <AssistantOpeningPlan source={confirmedResult ?? metadata?.aiResponse} />
                )}

                {awaitsConfirmation && (
                    <div className="mt-3" data-testid="ai-confirmation">
                        {(decision === "pending" || decision === "sending") && (
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={confirm}
                                    disabled={decision === "sending"}
                                    data-testid="ai-confirm"
                                    className="flex min-h-[44px] items-center gap-2 rounded-full bg-feuille-sauge px-4 text-base font-bold text-white disabled:opacity-60"
                                >
                                    <Check size={20} weight="bold" aria-hidden="true" />
                                    Confirmer
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDecision("cancelled")}
                                    disabled={decision === "sending"}
                                    data-testid="ai-cancel"
                                    className="flex min-h-[44px] items-center gap-2 rounded-full border-2 border-feuille-line bg-white px-4 text-base font-bold text-feuille-ink"
                                >
                                    <X size={20} weight="bold" aria-hidden="true" />
                                    Ne rien changer
                                </button>
                            </div>
                        )}
                        {decision === "cancelled" && (
                            <p className="text-base font-semibold" data-testid="ai-outcome">
                                Rien n&apos;a été modifié.
                            </p>
                        )}
                        {(decision === "done" || decision === "failed") && (
                            <p
                                className={`text-base font-semibold ${decision === "failed" ? "text-feuille-danger" : "text-feuille-sauge"}`}
                                data-testid="ai-outcome"
                            >
                                {outcome}
                            </p>
                        )}
                    </div>
                )}

                {!isUser && (
                    <AssistantReminder
                        result={confirmedResult ?? (metadata?.aiResponse?.status === "executed" ? metadata.aiResponse.result : null)}
                    />
                )}

                {message.metadata?.error && (
                    <div className="mt-2 flex items-center gap-2">
                        <WarningCircle
                            size={14}
                            weight="fill"
                            className="text-red-400 flex-shrink-0"
                        />
                        <span className="text-xs text-red-400">
                            Oups, je n'ai pas pu répondre.
                        </span>
                    </div>
                )}

                <div
                    className={`text-xs mt-2 ${isUser ? "text-white/70" : "text-gray-500 dark:text-gray-400"}`}
                >
                    {new Date(message.timestamp).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                    })}
                </div>
            </div>
        </div>
    );
};

export default MessageBubble;
