import { useRouter } from "expo-router";
import { PetForm } from "@/pets/PetForm";
import { Page } from "@/ui/Page";

const NewPetScreen = () => {
    const router = useRouter();
    const back = () => (router.canGoBack() ? router.back() : router.replace("/animaux"));
    return (
        <Page title="Ajouter un animal" onBack={back} testID="new-pet-screen">
            {/* Un animal sans menu n'est pas sur la feuille : sa fiche s'ouvre sur l'onglet Menu. */}
            <PetForm onSaved={(pet) => router.replace(`/animal/${pet.id}?onglet=menu`)} />
        </Page>
    );
};

export default NewPetScreen;
