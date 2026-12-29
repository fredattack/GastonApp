import React, { useEffect, useState } from "react";
import { Plus, WarningCircle } from "@phosphor-icons/react";
import type { SheetPet } from "@gastonapp/shared/types/sheet";
import { formatLongDate, formatShortDate } from "@gastonapp/shared/utils/sheet";
import Segmented from "../../components/Sheet/Segmented";
import TodayCare, { MissedCareAlert } from "../../components/Care/TodayCare";
import UnfinishedMeals from "../../components/Care/UnfinishedMeals";
import TreatmentEditor from "../../components/Care/TreatmentEditor";
import HealthSection from "../../components/Health/HealthSection";
import TreatmentsList from "../../components/Health/TreatmentsList";
import AppointmentsList from "../../components/Health/AppointmentsList";
import WeightsList from "../../components/Health/WeightsList";
import { useHealthToday } from "../../hooks/useHealthToday";

type Tab = "today" | "pet";
type Editing = { treatmentId?: number } | null;

const HealthPage: React.FC = () => {
    const [tab, setTab] = useState<Tab>("today");
    const [pets, setPets] = useState<SheetPet[]>([]);
    const [petId, setPetId] = useState<number | undefined>(undefined);
    const [editing, setEditing] = useState<Editing>(null);
    const [message, setMessage] = useState<string | null>(null);
    const shownPet = tab === "pet" ? petId : undefined;
    const { status, sheet, treatments, health, reload } = useHealthToday(shownPet);
    const pet = pets.find((candidate) => candidate.id === shownPet);

    useEffect(() => {
        if (sheet && shownPet === undefined) setPets(sheet.pets);
    }, [sheet, shownPet]);

    useEffect(() => {
        if (tab === "pet" && petId === undefined && pets.length > 0) setPetId(pets[0].id);
    }, [tab, petId, pets]);

    const who = pet ? ` pour ${pet.name}` : "";

    let body: React.ReactNode;
    if (status === "loading" || (tab === "pet" && petId === undefined && pets.length > 0)) {
        body = (
            <div data-testid="health-loading" aria-busy="true" className="space-y-2">
                <p className="sr-only">Chargement de la santé…</p>
                {[0, 1, 2].map((index) => (
                    <div key={index} className="h-[68px] animate-pulse rounded-2xl border border-feuille-line bg-feuille-surface" />
                ))}
            </div>
        );
    } else if (status === "error" || !sheet) {
        body = (
            <div role="alert" data-testid="health-error" className="rounded-2xl border-2 border-feuille-danger bg-feuille-danger-soft p-5 text-center">
                <WarningCircle size={44} className="mx-auto text-feuille-danger" aria-hidden="true" />
                <h2 className="mt-2 text-xl font-bold">La santé n'a pas pu être chargée</h2>
                <button
                    type="button"
                    onClick={reload}
                    className="mt-4 inline-flex min-h-[52px] items-center rounded-full bg-feuille-sauge px-6 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
                >
                    Réessayer
                </button>
            </div>
        );
    } else {
        body = (
            <div className="space-y-4">
                <MissedCareAlert sheet={sheet} />
                <HealthSection title="Soins du jour" testId="health-care">
                    <TodayCare
                        sheet={sheet}
                        onChanged={reload}
                        onOpen={(treatmentId) => setEditing({ treatmentId })}
                        emptyText={`Aucun soin à donner aujourd'hui${who}.`}
                    />
                </HealthSection>
                <HealthSection title="Repas pas finis" testId="health-unfinished">
                    <UnfinishedMeals sheet={sheet} emptyText="Tous les repas donnés ont été finis." />
                </HealthSection>
                <HealthSection title="Traitements en cours" testId="health-treatments">
                    <TreatmentsList treatments={treatments} emptyText={`Aucun traitement en cours${who}.`} />
                </HealthSection>
                <HealthSection title="Rendez-vous" testId="health-appointments">
                    <AppointmentsList
                        appointments={health.appointments}
                        emptyText={`Aucun rendez-vous de santé dans les 14 prochains jours${who}, rien en retard.`}
                    />
                </HealthSection>
                {health.weights.length > 0 && (
                    <HealthSection title="Poids" testId="health-weights">
                        <WeightsList weights={health.weights} />
                    </HealthSection>
                )}
            </div>
        );
    }

    return (
        <div className="min-h-0 flex-1 overflow-y-auto" data-testid="health-page" data-status={status}>
            <div className="mx-auto w-full max-w-3xl space-y-3 px-3 pb-8 pt-3">
                <header className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="truncate text-2xl font-bold leading-tight">Santé</h1>
                        <p className="truncate text-base leading-tight text-feuille-muted" data-testid="health-date">
                            {sheet ? (
                                <>
                                    <span className="min-[480px]:hidden">{formatShortDate(sheet.date)}</span>
                                    <span className="hidden min-[480px]:inline">{formatLongDate(sheet.date)}</span>
                                </>
                            ) : (
                                " "
                            )}
                        </p>
                    </div>
                    <button
                        type="button"
                        data-testid="health-add-treatment"
                        disabled={pets.length === 0}
                        onClick={() => setEditing({})}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-full border-2 border-feuille-line bg-feuille-surface px-4 text-base font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge disabled:opacity-50"
                    >
                        <Plus size={20} weight="bold" aria-hidden="true" />
                        Traitement
                    </button>
                </header>

                <div className="max-w-sm">
                    <Segmented<Tab>
                        label="Vue de la santé"
                        testId="health-tabs"
                        value={tab}
                        onChange={setTab}
                        options={[
                            { value: "today", label: "Aujourd'hui", testId: "health-tab-today" },
                            { value: "pet", label: "Par animal", testId: "health-tab-pet" },
                        ]}
                    />
                </div>

                {tab === "pet" && pets.length > 0 && (
                    <div role="radiogroup" aria-label="Animal" data-testid="health-pets" className="flex flex-wrap gap-1.5">
                        {pets.map((candidate) => (
                            <button
                                key={candidate.id}
                                type="button"
                                role="radio"
                                aria-checked={candidate.id === petId}
                                data-testid={`health-pet-${candidate.name}`}
                                onClick={() => setPetId(candidate.id)}
                                className={`min-h-[44px] rounded-full border-2 px-3 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge ${
                                    candidate.id === petId
                                        ? "border-feuille-sauge bg-feuille-sauge text-white"
                                        : "border-feuille-line bg-feuille-surface text-feuille-ink"
                                }`}
                            >
                                {candidate.name}
                            </button>
                        ))}
                    </div>
                )}

                {message && (
                    <p role="status" data-testid="health-message" className="rounded-xl bg-feuille-sauge-soft px-3 py-2 text-base font-semibold text-feuille-sauge">
                        {message}
                    </p>
                )}

                {tab === "pet" && pets.length === 0 && status === "ready" ? (
                    <p className="rounded-2xl border border-feuille-line bg-feuille-surface px-3 py-2.5 text-base">Aucun animal dans le foyer.</p>
                ) : (
                    body
                )}
            </div>

            {editing && (
                <TreatmentEditor
                    pets={pet ? [pet] : pets}
                    treatmentId={editing.treatmentId}
                    defaultSlot={sheet?.current_slot}
                    onClose={() => setEditing(null)}
                    onSaved={(saved) => {
                        setMessage(saved);
                        reload();
                    }}
                />
            )}
        </div>
    );
};

export default HealthPage;
