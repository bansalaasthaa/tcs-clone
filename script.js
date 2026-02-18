const articleContainer = document.querySelector('#article-container');
const loaderIndicator = document.querySelector('#loading-indicator');
const filterButtons = document.querySelectorAll('.filters__button');
const searchInput = document.querySelector('#search-input');
const searchOverlay = document.getElementById('search-overlay');
const searchOpenBtn = document.getElementById('search-open');
const searchCloseBtn = document.getElementById('search-close');
const searchResultsContainer = document.getElementById('search-results');
const headerElement = document.querySelector('.header');
const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
const mobileMenuElement = document.getElementById('mobile-menu');
const megaMenuSidebars = document.querySelectorAll('.mega-menu__sidebar');

let allArticles = [];
let activeArticles = [];
let currentIndex = 0;
const batchSize = 3;
let intersectionObserver;

async function init() {
    setupEventListeners();
    await fetchData();
    initInfiniteScroll();
}

async function fetchData() {
    try {
        const response = await fetch('data.json');
        const rawData = await response.json();
        allArticles = rawData.map((article, index) => ({
            ...article,
            id: `art-${index}`
        }));
        activeArticles = allArticles;

        if (filterButtons.length > 0) {
            filterButtons[0].classList.add('filters__button--active');
        }

        loadMoreArticles();
    } catch (error) {
        console.error('Error loading articles:', error);
    }
}

function createCardMarkup(article) {
    return `
        <div class="picture" data-category="${article.category.toLowerCase()}">
            <div class="picture__photo-column">
                <img src="${article.image.src}" 
                     alt="${article.title}" 
                     class="picture__img" 
                     loading="lazy" 
                     onload="this.classList.add('picture__img--loaded')">
            </div>
            <div class="picture__info-column">
                <h2 class="picture__title">${article.title}</h2>
                <p class="picture__description">${article.description}</p>
                <span class="picture__category">${article.category}</span>
            </div>
        </div>
    `;
}

//infinite scroll
function loadMoreArticles() {
    const nextBatch = activeArticles.slice(currentIndex, currentIndex + batchSize);

    nextBatch.forEach(article => {
        articleContainer.insertAdjacentHTML('beforeend', createCardMarkup(article));
    });

    currentIndex += batchSize;

    if (currentIndex >= activeArticles.length) {
        if (intersectionObserver) intersectionObserver.unobserve(loaderIndicator);
        loaderIndicator.classList.add('article-list__loader--hidden');
    } else {
        loaderIndicator.classList.remove('article-list__loader--hidden');
    }
}

function refreshGallery() {
    currentIndex = 0;
    articleContainer.innerHTML = '';
    if (intersectionObserver) intersectionObserver.observe(loaderIndicator);
    loadMoreArticles();
}

function getCategoryFilteredArticles() {
    const selected = Array.from(filterButtons)
        .filter(btn => btn.classList.contains('filters__button--active') && btn.textContent.trim().toLowerCase() !== 'all')
        .map(btn => btn.textContent.trim().toLowerCase());

    if (selected.length === 0) return allArticles;
    return allArticles.filter(card => selected.includes(card.category.toLowerCase()));
}

//search logic
function renderSearchDropdown(query) {
    const baseArticles = getCategoryFilteredArticles();
    const matches = baseArticles.filter(a => a.title.toLowerCase().includes(query)).slice(0, 10);

    if (matches.length > 0) {
        searchResultsContainer.innerHTML = matches.map(article => `
            <div class="search-overlay__result-item" data-id="${article.id}">
                ${article.title}
            </div>
        `).join('');
        searchResultsContainer.classList.add('search-overlay__results--active');

        const resultItems = searchResultsContainer.querySelectorAll('.search-overlay__result-item');
        resultItems.forEach(item => {
            item.addEventListener('click', () => {
                const articleId = item.dataset.id;
                searchInput.value = item.textContent.trim();
                activeArticles = allArticles.filter(a => a.id === articleId);
                refreshGallery();
                searchResultsContainer.classList.remove('search-overlay__results--active');
                searchOverlay.classList.remove('search-overlay--active');
            });
        });
    } else {
        searchResultsContainer.classList.remove('search-overlay__results--active');
    }
}

function setupEventListeners() {
    window.addEventListener('scroll', () => {
        headerElement.classList.toggle('header--scrolled', window.scrollY > 50);
    });

    if (searchOpenBtn) {
        searchOpenBtn.addEventListener('click', () => {
            searchOverlay.classList.add('search-overlay--active');
            searchInput.focus();
        });
    }

    if (searchCloseBtn) {
        searchCloseBtn.addEventListener('click', () => {
            searchOverlay.classList.remove('search-overlay--active');
            searchInput.value = '';
            searchResultsContainer.classList.remove('search-overlay__results--active');

            activeArticles = allArticles;
            filterButtons.forEach(btn => btn.classList.remove('filters__button--active'));
            if (filterButtons.length > 0) filterButtons[0].classList.add('filters__button--active');
            refreshGallery();
        });
    }

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const baseArticles = getCategoryFilteredArticles();

        if (query.length > 0) {
            renderSearchDropdown(query);

            activeArticles = baseArticles.filter(a =>
                a.title.toLowerCase().includes(query) ||
                a.description.toLowerCase().includes(query)
            );
            refreshGallery();
        } else {
            searchResultsContainer.classList.remove('search-overlay__results--active');
            activeArticles = baseArticles;
            refreshGallery();
        }
    });

    //filter
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            const clickedText = button.textContent.trim().toLowerCase();

            if (clickedText === 'all') {
                filterButtons.forEach(btn => btn.classList.remove('filters__button--active'));
                button.classList.add('filters__button--active');
            } else {
                filterButtons[0].classList.remove('filters__button--active');
                button.classList.toggle('filters__button--active');

                const currentSelected = Array.from(filterButtons)
                    .filter(btn => btn.classList.contains('filters__button--active') && btn.textContent.trim().toLowerCase() !== 'all');

                if (currentSelected.length === 4 || currentSelected.length === 0) {
                    filterButtons.forEach(btn => btn.classList.remove('filters__button--active'));
                    filterButtons[0].classList.add('filters__button--active');
                }
            }

            const query = searchInput.value.toLowerCase();
            const baseArticles = getCategoryFilteredArticles();

            if (query.length > 0) {
                activeArticles = baseArticles.filter(a =>
                    a.title.toLowerCase().includes(query) ||
                    a.description.toLowerCase().includes(query)
                );
                renderSearchDropdown(query);
            } else {
                activeArticles = baseArticles;
            }

            refreshGallery();
        });
    });

    const navItems = document.querySelectorAll('.header__nav-item');
    let menuTimeout;
    let enterTimeout;

    navItems.forEach(item => {
        const hasMega = item.querySelector('.mega-menu');
        if (hasMega) {
            item.addEventListener('mouseenter', () => {
                clearTimeout(menuTimeout);
                clearTimeout(enterTimeout);

                enterTimeout = setTimeout(() => {
                    if (!item.classList.contains('is-active')) {
                        navItems.forEach(i => {
                            if (i !== item) i.classList.remove('is-active');
                        });
                        item.classList.add('is-active');
                    }
                }, 150);
            });

            item.addEventListener('mouseleave', () => {
                clearTimeout(enterTimeout);
                menuTimeout = setTimeout(() => {
                    item.classList.remove('is-active');
                }, 500);
            });
        } else {
            item.addEventListener('mouseenter', () => {
                clearTimeout(menuTimeout);
                clearTimeout(enterTimeout);

                enterTimeout = setTimeout(() => {
                    navItems.forEach(i => i.classList.remove('is-active'));
                }, 150);
            });
        }
    });

    const megaMenus = document.querySelectorAll('.mega-menu');
    megaMenus.forEach(menu => {
        menu.addEventListener('mouseenter', () => {
            clearTimeout(menuTimeout);
            clearTimeout(enterTimeout);
        });
    });

    //hamburger(mobile menu)
    if (mobileMenuToggle) {
        mobileMenuToggle.addEventListener('click', () => {
            mobileMenuToggle.classList.toggle('header__hamburger--open');
            mobileMenuElement.classList.toggle('mobile-menu--open');
            document.body.classList.toggle('no-scroll');
        });
    }

    const menuHeaders = document.querySelectorAll('.mobile-menu__header');
    menuHeaders.forEach(header => {
        header.addEventListener('click', () => {
            const targetId = header.getAttribute('data-target');
            const sublist = document.getElementById(targetId);

            menuHeaders.forEach(h => {
                if (h !== header) {
                    h.classList.remove('mobile-menu__header--active');
                    const otherSublist = document.getElementById(h.getAttribute('data-target'));
                    if (otherSublist) otherSublist.classList.remove('mobile-menu__sublist--open');
                }
            });

            header.classList.toggle('mobile-menu__header--active');
            if (sublist) sublist.classList.toggle('mobile-menu__sublist--open');
        });
    });

    const subHeaders = document.querySelectorAll('.mobile-menu__sub-header');
    subHeaders.forEach(sub => {
        sub.addEventListener('click', (e) => {
            e.stopPropagation();
            const nestedId = sub.getAttribute('data-nested');
            const nestedList = document.getElementById(nestedId);

            const parentSublist = sub.closest('.mobile-menu__sublist');
            const siblingSubs = parentSublist.querySelectorAll('.mobile-menu__sub-header');

            siblingSubs.forEach(s => {
                if (s !== sub) {
                    s.classList.remove('mobile-menu__sub-header--active');
                    const sNested = document.getElementById(s.getAttribute('data-nested'));
                    if (sNested) sNested.classList.remove('mobile-menu__nested-list--open');
                }
            });

            sub.classList.toggle('mobile-menu__sub-header--active');
            if (nestedList) nestedList.classList.toggle('mobile-menu__nested-list--open');
        });
    });

    //mega menu hover 
    megaMenuSidebars.forEach(sidebar => {
        sidebar.addEventListener('mouseover', (e) => {
            const link = e.target.closest('.mega-menu__link');
            if (!link) return;

            const paneId = link.getAttribute('data-pane');
            if (!paneId) return;

            const allLinks = sidebar.querySelectorAll('.mega-menu__link');
            allLinks.forEach(l => l.classList.remove('mega-menu__link--active'));
            link.classList.add('mega-menu__link--active');

            const megaMenu = sidebar.closest('.mega-menu');
            const panes = megaMenu.querySelectorAll('.mega-menu__pane');
            panes.forEach(pane => pane.classList.remove('mega-menu__pane--active'));

            const targetPane = document.getElementById(`pane-${paneId}`);
            if (targetPane) targetPane.classList.add('mega-menu__pane--active');
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            searchOverlay.classList.remove('search-overlay--active');
        }
    });
}

// infinite scroll

function initInfiniteScroll() {
    intersectionObserver = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
            loadMoreArticles();
        }
    }, {
        root: null,
        rootMargin: '200px',
        threshold: 0
    });

    if (loaderIndicator) {
        intersectionObserver.observe(loaderIndicator);
    }
}

document.addEventListener('DOMContentLoaded', init);
