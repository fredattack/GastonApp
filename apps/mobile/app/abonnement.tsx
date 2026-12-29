import { ALWAYS_OPEN, INCLUDED, subscriptionText } from "@gastonapp/shared/utils/subscription";
import { useRouter } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { Linking, Platform } from "react-native";
import { SITE_URL } from "@/api/client";
import type { Offer } from "@/billing/offer";
import { canBuy, useSubscription } from "@/billing/useSubscription";
import { Problem } from "@/ui/form";
import { Body, Button, Card, Notice, Title } from "@/ui/kit";
import { Loaded } from "@/ui/Loaded";
import { Page } from "@/ui/Page";

const STORE = Platform.OS === "ios" ? "l'App Store" : "Google Play";
const ACCOUNT = Platform.OS === "ios" ? "votre compte Apple" : "votre compte Google Play";

const OfferCard = ({ offer, busy, onBuy }: { offer: Offer; busy: boolean; onBuy: () => void }) => (
    <Card>
        <Title>
            {offer.price} {offer.period.price}
        </Title>
        <Body>
            Gaston pour tout le foyer. {offer.price} sont prélevés dès aujourd&apos;hui sur {ACCOUNT}, puis {offer.period.renewal}, jusqu&apos;à ce que vous arrêtiez.
        </Body>
        <Button label={`S'abonner, ${offer.price} ${offer.period.price}`} onPress={onBuy} disabled={busy} />
    </Card>
);

const SubscriptionScreen = () => {
    const router = useRouter();
    const { data, error, reload, offers, busy, message, problem, buy, restore, hasTill } = useSubscription();
    const back = () => (router.canGoBack() ? router.back() : router.replace("/foyer"));
    const manageUrl = data?.management_url;

    return (
        <Page title="Abonnement" onBack={back} testID="subscription-screen">
            <Loaded waiting={!data} error={data ? null : error} label="Chargement de l'abonnement" onRetry={reload} />
            {data && (
                <Card>
                    <Body>{subscriptionText(data)}</Body>
                    {data.selling && data.state !== "active" && <Body>{ALWAYS_OPEN}</Body>}
                    {manageUrl && <Button kind="outline" label="Gérer ou arrêter l'abonnement" onPress={() => Linking.openURL(manageUrl)} />}
                </Card>
            )}
            {message && <Notice>{message}</Notice>}
            <Problem>{problem}</Problem>
            {data && data.selling && canBuy(data) && (
                <>
                    <Card>
                        <Title>Avec l&apos;abonnement</Title>
                        {INCLUDED.map((line) => (
                            <Body key={line}>{line}</Body>
                        ))}
                    </Card>
                    {hasTill && <Loaded waiting={!offers} error={null} label="Chargement des prix" onRetry={reload} />}
                    {(!hasTill || offers?.length === 0) && <Notice>L&apos;achat n&apos;est pas disponible pour l&apos;instant sur cet appareil.</Notice>}
                    {offers?.map((offer) => (
                        <OfferCard key={offer.id} offer={offer} busy={busy} onBuy={() => buy(offer)} />
                    ))}
                    {!!offers?.length && (
                        <Body muted>
                            L&apos;abonnement se renouvelle tout seul. Pour l&apos;arrêter, ouvrez les abonnements de {STORE} au moins 24 heures avant la date de renouvellement : il reste actif
                            jusqu&apos;à cette date.
                        </Body>
                    )}
                    {hasTill && <Button kind="outline" label="Restaurer un achat" onPress={restore} disabled={busy} />}
                </>
            )}
            {data?.selling && (
                <>
                    <Button kind="link" label="Conditions d'utilisation" onPress={() => openBrowserAsync(`${SITE_URL}/cgu`)} />
                    <Button kind="link" label="Confidentialité" onPress={() => openBrowserAsync(`${SITE_URL}/privacy`)} />
                </>
            )}
        </Page>
    );
};

export default SubscriptionScreen;
