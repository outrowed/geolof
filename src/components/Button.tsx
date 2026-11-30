import type { ComponentPropsWithoutRef } from "react";
import type { Link } from "react-router-dom";
import styles from "./Button.module.css";

const variants = {
    red: styles.red,
    blue: styles.blue,
    light: styles.light,
    ghost: styles.ghost,
};
export type ButtonVariant = keyof typeof variants;

type SharedProps = { variant?: ButtonVariant; size?: "sm" };
type ButtonProps = SharedProps &
    (
        | ({ as?: "button" } & ComponentPropsWithoutRef<"button">)
        | ({ as: "a"; disabled?: never } & ComponentPropsWithoutRef<"a">)
        | ({ as: typeof Link; disabled?: never } & ComponentPropsWithoutRef<
              typeof Link
          >)
    );

export function Button({ variant = "blue", size, ...props }: ButtonProps) {
    const className = [
        styles.btn,
        variants[variant],
        size === "sm" && styles.sm,
        props.className,
    ]
        .filter(Boolean)
        .join(" ");

    if (props.as === "a") {
        const { as: _as, ...linkProps } = props;
        return <a {...linkProps} className={className} />;
    }

    if ("to" in props) {
        const { as: RouterLink, ...linkProps } = props;
        return <RouterLink {...linkProps} className={className} />;
    }

    const { as: _as, type = "button", ...buttonProps } = props;
    return <button {...buttonProps} type={type} className={className} />;
}
