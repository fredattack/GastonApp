import { useRouter } from "expo-router";
import { useState } from "react";
import { joinTokenIn } from "@/auth/joinToken";
import { Body, Brand, Button, Card, Field, Notice, Screen, Title } from "@/ui/kit";

const PasteLinkScreen = () => {
    const router = useRouter();
    const [link, setLink] = useState("");
    const [error, setError] = useState<string | null>(null);

    const submit = () => {
        const token = joinTokenIn(link);
        setError(token ? null : "Ce lien n'est pas complet. Copiez-le en entier depuis le message reçu.");
        if (token) router.push({ pathname: "/rejoindre/[token]", params: { token } });
    };

    return (
        <Screen testID="paste-link-screen">
            <Card>
                <Brand />
                <Title>Rejoindre un foyer</Title>
                <Body muted>Collez ici le lien que vous avez reçu.</Body>
                {error && <Notice tone="danger">{error}</Notice>}
                <Field label="Lien reçu" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} keyboardType="url" onSubmitEditing={submit} />
                <Button label="Continuer" onPress={submit} />
                <Button kind="link" label="Revenir" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
            </Card>
        </Screen>
    );
};

export default PasteLinkScreen;
