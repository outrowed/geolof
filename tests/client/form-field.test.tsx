// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Input } from "../../src/components/Control";
import { Field } from "../../src/components/Field";

afterEach(cleanup);

it("keeps existing descriptions and connects the control to its own hint and error", () => {
    function sample(error?: string) {
        return (
            <>
                <p id="extra">Huruf dan angka.</p>
                <Field
                    label="Nama barang"
                    name="title"
                    required
                    hint="Contoh: Dompet."
                    error={error}
                >
                    <Input aria-describedby="extra" />
                </Field>
            </>
        );
    }

    const { rerender } = render(sample("Nama barang wajib diisi."));
    const input = screen.getByRole("textbox", { name: "Nama barang" });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-required")).toBe("true");
    const ids = input.getAttribute("aria-describedby")?.split(" ") ?? [];
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual([
        "Huruf dan angka.",
        "Contoh: Dompet.",
        "Nama barang wajib diisi.",
    ]);

    rerender(sample());
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(input.getAttribute("aria-describedby")).toBe(
        ids.slice(0, 2).join(" "),
    );
});
