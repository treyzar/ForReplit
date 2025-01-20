const modal = new bootstrap.Modal(document.getElementById("modalEditOrder"))

htmx.on("htmx:afterSwap", (e) => {
    // Response targeting #dialog => show the modal
    if (e.detail.target.id === "dialogEditOrder") {
        modal.show()
    }
})

htmx.on("htmx:beforeSwap", (e) => {
    // Empty response targeting #dialog => hide the modal
    if (e.detail.target.id === "dialogEditOrder" && !e.detail.xhr.response) {
        modal.hide()
        e.detail.shouldSwap = false
    }
})

htmx.on("hidden.bs.modal", () => {
    document.getElementById("dialogEditOrder").innerHTML = ""
})
htmx.on("htmx:afterRequest", (event) => {
    if (event.detail.xhr.status === 204) {
        window.location.reload(); // Автоматическая перезагрузка страницы
    }
});