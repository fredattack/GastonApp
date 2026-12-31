import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Info,
    FirstAid,
    BowlFood,
    Images,
    CalendarDots,
    ClockCounterClockwise,
} from "@phosphor-icons/react";

import { useToast } from "../../../providers/ToastProvider";
import PetForm from "../../../components/Pets/form/PetForm";
import PetMenuTab from "../../../components/Pets/PetMenuTab";
import PetGalleryTab from "../../../components/Pets/PetGalleryTab";
import PetCareTab from "../../../components/Pets/PetCareTab";
import PetProfilePhoto from "../../../components/Pets/PetProfilePhoto";
import { usePets } from "../../../contexts/PetsContext";
import { modelService } from "../../../services";
import { logger } from "@/utils/logger";

const tabs = [
    { key: "infos", icon: Info },
    { key: "cares", icon: FirstAid },
    { key: "fooding", icon: BowlFood },
    { key: "galleries", icon: Images },
    { key: "events", icon: CalendarDots },
    { key: "timeline", icon: ClockCounterClockwise },
];

const ThePetFormPage = ({ pet }: { pet?: Pet }) => {
    const { t } = useTranslation();
    const { addToast } = useToast();
    const { id } = useParams();
    const navigate = useNavigate();
    const { pets, refreshPets } = usePets();
    const [changedPet, setChangedPet] = useState<Pet | null>(null);
    const listedPet = id ? pets.find((p) => String(p.id) === String(id)) : undefined;
    const currentPet = changedPet && String(changedPet.id) === String(id) ? changedPet : listedPet;

    const onPetChanged = (next: Pet) => {
        setChangedPet(next);
        refreshPets();
    };
    const [searchParams] = useSearchParams();

    const [formData, setFormData] = useState<PetFormData>({
        birthDate: pet?.birthDate ?? "",
        created_at: pet?.created_at ?? "",
        id: pet?.id ?? null,
        isActive: pet?.isActive ?? true,
        name: pet?.name ?? "",
        order: pet?.order ?? 0,
        ownerId: pet?.ownerId ?? "",
        species: pet?.species ?? "dog",
        breed: "",
        gender: pet?.gender ?? "",
    });

    const openTreatmentEditor = searchParams.get("ajout") === "traitement";

    const [activeTab, setActiveTab] = useState(
        ({ alimentation: "fooding", galeries: "galleries", soins: "cares" } as Record<string, string>)[searchParams.get("onglet") ?? ""] ?? "infos",
    );

    useEffect(() => {
        if (id) {
            // Chercher le pet dans le contexte (deja charge) plutot que via API
            const found = pets.find((p) => String(p.id) === String(id));
            if (found) {
                setFormData({
                    birthDate: found.birthDate || "",
                    created_at: found.created_at || "",
                    id: found.id || null,
                    isActive: found.isActive ?? true,
                    name: found.name || "",
                    order: found.order || 0,
                    ownerId: found.ownerId || "",
                    species: found.species || "dog",
                    breed: found.breed || "",
                    gender: found.gender ?? "",
                });
            }
        }
    }, [pet, id, pets]);

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ) => {
        const target = e.target as HTMLInputElement | HTMLSelectElement;
        const { name, value, type } = target;
        const { checked } = target as HTMLInputElement;
        setFormData((prevState) => ({
            ...prevState,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const petFormRef = useRef<{ handleSubmit: () => Promise<void> }>(null);

    const handleCancel = () => {
        navigate("/content/pets");
    };

    // Le formulaire enregistre lui-même l'animal : ici on revient à la liste.
    const handleSubmit = () => {
        navigate("/content/pets");
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case "infos":
                return (
                    <PetForm
                        ref={petFormRef}
                        petFormData={formData}
                        onChange={handleChange}
                        onCancel={handleCancel}
                        onSubmit={handleSubmit}
                        submitable
                    />
                );
            case "galleries":
                return currentPet ? <PetGalleryTab pet={currentPet} onPetChanged={onPetChanged} /> : null;
            case "events":
                return (
                    <div className="py-12 text-center text-feuille-muted">
                        <CalendarDots size={40} className="mx-auto mb-3 text-feuille-muted" />
                        <p className="text-sm">{t("pets.tab_events")} - Bientôt disponible</p>
                    </div>
                );
            case "timeline":
                return (
                    <div className="py-12 text-center text-feuille-muted">
                        <ClockCounterClockwise size={40} className="mx-auto mb-3 text-feuille-muted" />
                        <p className="text-sm">{t("pets.tab_timeline")} - Bientôt disponible</p>
                    </div>
                );
            default:
                return null;
        }
    };

    const title = id ? currentPet?.name || t("pets.edit_title") : t("pets.create_title");

    return (
        <div className="py-6 pb-24 md:pb-6">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm mb-5">
                <Link
                    to="/content/pets"
                    className="text-primary-500 hover:text-primary-600 font-medium transition-colors"
                >
                    {t("pets.breadcrumb")}
                </Link>
                <span className="text-feuille-muted">/</span>
                <span className="text-feuille-muted">{title}</span>
            </nav>

            {/* Titre */}
            <h1 className="text-xl font-bold text-dark mb-6">{title}</h1>

            {id && currentPet && (
                <PetProfilePhoto
                    pet={currentPet}
                    onPetChanged={onPetChanged}
                    onOpenGallery={() => setActiveTab("galleries")}
                />
            )}

            {/* Tabs (edit mode only) */}
            {id && (
                <div className="flex gap-1 mb-6 overflow-x-auto pb-1 -mx-1 px-1">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                data-testid={`pet-tab-${tab.key}`}
                                aria-pressed={isActive}
                                onClick={() => setActiveTab(tab.key)}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                                    isActive
                                        ? "bg-primary-400 text-white shadow-ds-sm"
                                        : "text-feuille-muted hover:bg-lin-2 hover:text-dark"
                                }`}
                            >
                                <Icon size={18} weight={isActive ? "bold" : "regular"} />
                                {t(`pets.tab_${tab.key}`)}
                            </button>
                        );
                    })}
                </div>
            )}

            {id && activeTab === "cares" ? (
                currentPet ? (
                    <PetCareTab
                        pet={{ id: Number(currentPet.id), name: currentPet.name, species: currentPet.species ?? null }}
                        openEditorOnMount={openTreatmentEditor}
                    />
                ) : null
            ) : id && activeTab === "fooding" ? (
                <PetMenuTab
                    petId={Number(id)}
                    petName={formData.name}
                    species={formData.species}
                />
            ) : (
                <div className="bg-white rounded-xl shadow-ds-sm p-6 md:p-8">
                    <form
                        noValidate
                        onSubmit={(e) => {
                            e.preventDefault();
                            petFormRef.current?.handleSubmit();
                        }}
                    >
                        {renderTabContent()}
                    </form>
                </div>
            )}
        </div>
    );
};

export default ThePetFormPage;
