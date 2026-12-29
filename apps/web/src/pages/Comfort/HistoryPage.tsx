import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle, Circle, CircleHalf } from "@phosphor-icons/react";
import { HISTORY_LABELS, historyDetails, historyTitle } from "@gastonapp/shared/utils/comfort";
import { comfortService, HistoryDay } from "../../services/ComfortService";
import PageFrame, { card, LoadError } from "./PageFrame";

const STATUS = {
    all: { style: "text-feuille-sauge", Icon: CheckCircle },
    partial: { style: "text-feuille-dur", Icon: CircleHalf },
    none: { style: "text-feuille-muted", Icon: Circle },
} as const;

/** Les 30 derniers jours : nourri ou non, et par qui. */
const HistoryPage: React.FC = () => {
    const [days, setDays] = useState<HistoryDay[] | null>(null);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            setDays(await comfortService.history(30));
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    return (
        <PageFrame title="Historique" testId="history-page">
            <p className="mb-3 text-lg text-feuille-muted">Les 30 derniers jours, du plus récent au plus ancien.</p>
            {failed && <LoadError onRetry={load} what="L'historique" />}
            {!days && !failed && <p aria-busy="true" className="text-lg">Chargement…</p>}
            {days && (
                <ul className={`${card} divide-y divide-feuille-line !p-0`} data-testid="history-days">
                    {days.map((day) => {
                        const status = STATUS[day.status];
                        return (
                            <li key={day.date} data-testid={`history-${day.date}`} data-status={day.status} className="flex min-h-[64px] items-center gap-3 px-4 py-2">
                                <status.Icon size={32} weight={day.status === "all" ? "fill" : "regular"} className={`flex-shrink-0 ${status.style}`} aria-hidden="true" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-lg font-bold leading-tight first-letter:uppercase">
                                        {historyTitle(day.date)}
                                    </p>
                                    <p className="text-base leading-tight text-feuille-muted">
                                        <span className={`font-semibold ${status.style}`}>{HISTORY_LABELS[day.status]}</span>
                                        {historyDetails(day)}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </PageFrame>
    );
};

export default HistoryPage;
