function deleteDnd() {
    const table = document.querySelector('#result_list');
    const dndList = table.querySelectorAll('.drag-handler');
    const dndTh = table.querySelector('.oder-grabber');

    dndTh.style.display = 'none';

    for (let i = 0; i < dndList.length; i++) {
        dndList[i].style.display = 'none';
    }
}

document.addEventListener('DOMContentLoaded', deleteDnd);
