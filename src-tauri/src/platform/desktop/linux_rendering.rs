//! Configure WebKit before GTK, Tauri or backend threads start.
use std::ffi::OsString;

const DISABLE_DMABUF: &str = "WEBKIT_DISABLE_DMABUF_RENDERER";
const FORCE_SHM: &str = "WEBKIT_DMABUF_RENDERER_FORCE_SHM";
const SKIA_CPU: &str = "WEBKIT_SKIA_ENABLE_CPU_RENDERING";

pub fn configure() {
    // Includes hybrid laptops: the primary GPU need not be the NVIDIA device
    // whose EGL libraries WebKit loads. Keep this workaround out of X11 and
    // non-NVIDIA sessions, and respect an explicit launcher/user override.
    let nvidia_loaded = std::path::Path::new("/sys/module/nvidia/version").exists();
    for (name, value) in compatibility_env(nvidia_loaded, |name| std::env::var_os(name)) {
        std::env::set_var(name, value);
    }
}

/// The WebKit variables to set before GTK starts, on NVIDIA Wayland only.
///
/// WebKitGTK 2.54/NVIDIA Wayland can stop delivering frames after scrolling
/// Queue and leaving it, while JS and Rust audio still run. The old fix,
/// `WEBKIT_DISABLE_DMABUF_RENDERER=1`, also turns off hardware acceleration and
/// compositing on 2.54: every frame is painted on the CPU at full window size,
/// so large or full-screen windows drop frames. Instead keep GPU compositing
/// and hand frames over through shared memory (`FORCE_SHM`), which avoids the
/// DMA-BUF stall. Skia GPU rasterization on 2.54 draws some images black until
/// they are repainted (covers in scrolled lists), so rasterize on the CPU
/// (`SKIA_ENABLE_CPU_RENDERING`); only damaged tiles are redrawn and layers
/// are still composited on the GPU. Verified on NVIDIA 620.85, niri, 2.54.4.
fn compatibility_env(
    nvidia_loaded: bool,
    env: impl Fn(&str) -> Option<OsString>,
) -> Vec<(&'static str, &'static str)> {
    if !needs_compatibility_renderer(nvidia_loaded, &env) {
        return Vec::new();
    }
    [(FORCE_SHM, "1"), (SKIA_CPU, "1")]
        .into_iter()
        .filter(|(name, _)| env(name).is_none())
        .collect()
}

fn needs_compatibility_renderer(
    nvidia_loaded: bool,
    env: &impl Fn(&str) -> Option<OsString>,
) -> bool {
    // A user who picked a renderer (either transport variable) keeps it.
    if !nvidia_loaded || env(DISABLE_DMABUF).is_some() || env(FORCE_SHM).is_some() {
        return false;
    }
    if env("GDK_BACKEND")
        .is_some_and(|backend| backend.to_string_lossy().split(',').next() == Some("x11"))
    {
        return false;
    }
    env("WAYLAND_DISPLAY").is_some_and(|display| !display.is_empty())
        || env("XDG_SESSION_TYPE").is_some_and(|session| session == "wayland")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lookup<'a>(values: &'a [(&'a str, &'a str)]) -> impl Fn(&str) -> Option<OsString> + 'a {
        move |key| {
            values
                .iter()
                .find(|(name, _)| *name == key)
                .map(|(_, value)| OsString::from(value))
        }
    }

    fn detect(nvidia: bool, values: &[(&str, &str)]) -> bool {
        needs_compatibility_renderer(nvidia, &lookup(values))
    }

    #[test]
    fn keeps_the_gpu_with_shared_memory_and_cpu_raster_instead_of_disabling_dmabuf() {
        let set = compatibility_env(true, lookup(&[("WAYLAND_DISPLAY", "wayland-1")]));
        assert_eq!(set, vec![(FORCE_SHM, "1"), (SKIA_CPU, "1")]);
        assert!(
            set.iter().all(|(name, _)| *name != DISABLE_DMABUF),
            "never paint everything on the CPU"
        );
    }

    #[test]
    fn respects_a_users_own_renderer_choices() {
        assert!(
            compatibility_env(true, lookup(&[("WAYLAND_DISPLAY", "w"), (FORCE_SHM, "0")]))
                .is_empty()
        );
        let set = compatibility_env(true, lookup(&[("WAYLAND_DISPLAY", "w"), (SKIA_CPU, "0")]));
        assert_eq!(
            set,
            vec![(FORCE_SHM, "1")],
            "only the unset variable is added"
        );
        assert!(compatibility_env(false, lookup(&[("WAYLAND_DISPLAY", "w")])).is_empty());
    }

    #[test]
    fn covers_wayland_and_hybrid_nvidia_sessions() {
        assert!(detect(true, &[("WAYLAND_DISPLAY", "wayland-1")]));
        assert!(detect(true, &[("XDG_SESSION_TYPE", "wayland")]));
        assert!(detect(
            true,
            &[
                ("WAYLAND_DISPLAY", "wayland-1"),
                ("GDK_BACKEND", "wayland,x11")
            ]
        ));
    }

    #[test]
    fn leaves_other_graphics_sessions_unchanged() {
        assert!(!detect(false, &[("WAYLAND_DISPLAY", "wayland-1")]));
        assert!(!detect(true, &[("XDG_SESSION_TYPE", "x11")]));
        assert!(!detect(true, &[("WAYLAND_DISPLAY", "")]));
        assert!(!detect(true, &[]));
        assert!(!detect(
            true,
            &[
                ("WAYLAND_DISPLAY", "wayland-1"),
                ("GDK_BACKEND", "x11,wayland")
            ]
        ));
    }

    #[test]
    fn preserves_explicit_overrides_including_empty_and_zero() {
        for value in ["1", "0", ""] {
            assert!(!detect(
                true,
                &[("WAYLAND_DISPLAY", "wayland-1"), (DISABLE_DMABUF, value)]
            ));
        }
    }
}
