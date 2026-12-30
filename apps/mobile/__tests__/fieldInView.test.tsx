import { fireEvent, render, screen } from "@testing-library/react-native";
import { ScrollView, TextInput } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BottomSheet } from "@/ui/BottomSheet";
import { offsetToShow } from "@/ui/useFieldInView";

it.each([
    ["déjà visible", { y: 100, height: 52 }, { offset: 0, height: 300 }, null],
    ["sous le clavier", { y: 500, height: 100 }, { offset: 0, height: 300 }, 316],
    ["au-dessus de ce qui se voit", { y: 100, height: 52 }, { offset: 200, height: 300 }, 68],
    ["tout en haut", { y: 10, height: 52 }, { offset: 50, height: 300 }, 0],
    ["plus haut que la place restante", { y: 200, height: 400 }, { offset: 0, height: 300 }, 168],
    ["plus haut que la place restante, déjà calé", { y: 200, height: 400 }, { offset: 168, height: 300 }, null],
])("un champ %s", (_, field, view, offset) => {
    expect(offsetToShow(field, view)).toBe(offset);
});

it("la fenêtre fait défiler jusqu'au champ quand le clavier la rétrécit", async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, "scrollTo").mockImplementation(() => undefined);
    const measureLayout = jest.fn((_content: unknown, done: (x: number, y: number, width: number, height: number) => void) => done(0, 500, 300, 100));
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({ measureLayout } as never);
    await render(
        <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, bottom: 34, left: 0, right: 0 } }}>
            <BottomSheet title="Ajouter" onClose={() => undefined} testID="sheet">
                <TextInput accessibilityLabel="Note" />
            </BottomSheet>
        </SafeAreaProvider>,
    );
    await fireEvent(screen.getByTestId("sheet-scroll"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 300 } } });
    expect(measureLayout).toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledWith({ y: 316, animated: true });
});
