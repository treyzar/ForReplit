function updateProgressBar(orderStatus) {
    const progressBar = document.getElementById("progressbar-2");
    const liElements = progressBar.getElementsByTagName("li");
    
    // Remove the 'active' class from all li elements
    for (let i = 0; i < liElements.length; i++) {
        liElements[i].classList.remove("active");
    }
    
    // Add the 'active' class to the appropriate li elements based on the orderStatus
    switch (orderStatus) {
        case "N":
            liElements[0].classList.add("active");
            liElements[0].classList.add("progress-bar");
            liElements[0].classList.add("progress-bar-striped");
            liElements[0].classList.add("progress-bar-animated");
            break;
        case "P":
            liElements[0].classList.add("active");
            liElements[0].classList.add("progress-bar");
            liElements[0].classList.add("progress-bar-striped");
            liElements[0].classList.add("progress-bar-animated");
            liElements[1].classList.add("active");
            liElements[1].classList.add("progress-bar");
            liElements[1].classList.add("progress-bar-striped");
            liElements[1].classList.add("progress-bar-animated");
            break;
        case "C":
            liElements[0].classList.add("active");
            liElements[0].classList.add("progress-bar");
            liElements[0].classList.add("progress-bar-striped");
            liElements[0].classList.add("progress-bar-animated");
            liElements[1].classList.add("active");
            liElements[1].classList.add("progress-bar");
            liElements[1].classList.add("progress-bar-striped");
            liElements[1].classList.add("progress-bar-animated");
            liElements[2].classList.add("active");
            liElements[2].classList.add("progress-bar");
            liElements[2].classList.add("progress-bar-striped");
            liElements[2].classList.add("progress-bar-animated");
            break;
        case "T":
            liElements[0].classList.add("active");
            liElements[0].classList.add("progress-bar");
            liElements[0].classList.add("progress-bar-striped");
            liElements[0].classList.add("progress-bar-animated");
            liElements[1].classList.add("active");
            liElements[1].classList.add("progress-bar");
            liElements[1].classList.add("progress-bar-striped");
            liElements[1].classList.add("progress-bar-animated");
            liElements[2].classList.add("active");
            liElements[2].classList.add("progress-bar");
            liElements[2].classList.add("progress-bar-striped");
            liElements[2].classList.add("progress-bar-animated");
            liElements[3].classList.add("active");
            liElements[3].classList.add("progress-bar");
            liElements[3].classList.add("progress-bar-striped");
            liElements[3].classList.add("progress-bar-animated");
            break;
        case "A":
            liElements[0].classList.add("active");
            liElements[0].classList.add("progress-bar");
            liElements[0].classList.add("progress-bar-striped");
            liElements[0].classList.add("progress-bar-animated");
            liElements[1].classList.add("active");
            liElements[1].classList.add("progress-bar");
            liElements[1].classList.add("progress-bar-striped");
            liElements[1].classList.add("progress-bar-animated");
            liElements[2].classList.add("active");
            liElements[2].classList.add("progress-bar");
            liElements[2].classList.add("progress-bar-striped");
            liElements[2].classList.add("progress-bar-animated");
            liElements[3].classList.add("active");
            liElements[3].classList.add("progress-bar");
            liElements[3].classList.add("progress-bar-striped");
            liElements[3].classList.add("progress-bar-animated");
            break;
        default:
            console.error("Invalid order status");
    }
}

// Get the order_status value from the data attribute
const orderStatus = document.getElementById("order_status").dataset.orderStatus;
updateProgressBar(orderStatus);