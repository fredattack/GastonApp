import { type ComponentRef, useCallback, useEffect, useRef } from "react";
import { Keyboard, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, TextInput, type View } from "react-native";

/** Le libellé au-dessus du champ, et un peu d'air en dessous. */
const ABOVE = 32;
const BELOW = 16;

/** Où faire défiler pour voir le champ en entier, ou null s'il se voit déjà. */
export const offsetToShow = (field: { y: number; height: number }, view: { offset: number; height: number }): number | null => {
    const top = Math.max(0, field.y - ABOVE);
    const bottom = field.y + field.height + BELOW;
    if (top < view.offset || bottom - top > view.height) return top === view.offset ? null : top;
    return bottom > view.offset + view.height ? bottom - view.height : null;
};

/**
 * Garde le champ en cours de saisie au-dessus du clavier, dans une fenêtre qui rétrécit pour lui faire place.
 * iOS ne le fait pas pour une ScrollView qui change de taille, et `automaticallyAdjustKeyboardInsets` compterait le clavier deux fois.
 */
export const useFieldInView = () => {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const content = useRef<ComponentRef<typeof View>>(null);
    const view = useRef({ offset: 0, height: 0 });

    const show = useCallback(() => {
        // Absent du navigateur, qui fait défiler tout seul.
        const field = TextInput.State.currentlyFocusedInput?.();
        if (!field || !content.current || view.current.height === 0) return;
        field.measureLayout(
            content.current,
            (_x, y, _width, height) => {
                const offset = offsetToShow({ y, height }, view.current);
                if (offset !== null) scroll.current?.scrollTo({ y: offset, animated: true });
            },
            () => undefined,
        );
    }, []);

    useEffect(() => {
        const subscription = Keyboard.addListener("keyboardDidShow", show);
        return () => subscription.remove();
    }, [show]);

    return {
        content,
        scrollProps: {
            ref: scroll,
            testID: "sheet-scroll",
            scrollEventThrottle: 16,
            onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
                view.current.offset = nativeEvent.contentOffset.y;
            },
            onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
                view.current.height = nativeEvent.layout.height;
                show();
            },
            onContentSizeChange: show,
        },
    };
};
