// Setup MiniSearch for articles
const miniSearch = new MiniSearch({
  fields: ['title', 'url', 'author'],
  storeFields: ['title', 'url', 'author'],
  tokenize: (term) => {
    if (typeof term === 'string') term = term.toLowerCase();
    // @ts-ignore
    const segmenter = Intl.Segmenter && new Intl.Segmenter("zh", { granularity: "word" });
    if (!segmenter) return [term];
    const tokens = [];
    for (const seg of segmenter.segment(term)) {
      // @ts-ignore
      tokens.push(seg.segment);
    }
    return tokens;
  },
})

// Select DOM elements
const $app = document.querySelector('.App')
const $search = document.querySelector('.Search')
const $searchInput = document.querySelector('.Search input')
const $clearButton = document.querySelector('.Search button.clear')
const $articleList = document.querySelector('.ArticleList')
const $explanation = document.querySelector('.Explanation')
const $suggestionList = document.querySelector('.SuggestionList')
const $options = document.querySelector('.AdvancedOptions form')

// Fetch and index data
$app.classList.add('loading')
let articles = []

fetch('articles.json')
  .then(response => response.json())
  .then((allArticles) => {
    // 为每个文章添加唯一 id 字段
    articles = allArticles.map((item, idx) => ({ ...item, id: idx + 1 }))
    return miniSearch.addAll(articles)
  }).then(() => {
    $app.classList.remove('loading')
    renderSearchResults(articles)
  })

// Bind event listeners:

// Typing into search bar updates search results and suggestions
$searchInput.addEventListener('input', (event) => {
  const query = $searchInput.value
  const results = (query.length > 1) ? getSearchResults(query) : articles
  renderSearchResults(results)
  const suggestions = (query.length > 1) ? getSuggestions(query) : []
  renderSuggestions(suggestions)
})

// Clicking on clear button clears search and suggestions
$clearButton.addEventListener('click', () => {
  $searchInput.value = ''
  $searchInput.focus()
  renderSearchResults(articles)
  renderSuggestions([])
})

// Clicking on a suggestion selects it
$suggestionList.addEventListener('click', (event) => {
  const $suggestion = event.target
  if ($suggestion.classList.contains('Suggestion')) {
    const query = $suggestion.innerText.trim()
    $searchInput.value = query
    $searchInput.focus()
    const results = getSearchResults(query)
    renderSearchResults(results)
    renderSuggestions([])
  }
})

// Pressing up/down/enter key while on search bar navigates through suggestions
$search.addEventListener('keydown', (event) => {
  const key = event.key
  if (key === 'ArrowDown') {
    selectSuggestion(+1)
  } else if (key === 'ArrowUp') {
    selectSuggestion(-1)
  } else if (key === 'Enter' || key === 'Escape') {
    $searchInput.blur()
    renderSuggestions([])
  } else {
    return
  }
  const query = $searchInput.value
  const results = getSearchResults(query)
  renderSearchResults(results)
})

// Clicking outside of search bar clears suggestions
$app.addEventListener('click', (event) => {
  renderSuggestions([])
})

// Define functions and support variables
const searchOptions = {
  fuzzy: 0.2,
  prefix: true,
  fields: ['title', 'url', 'author'],
  combineWith: 'OR',
  filter: null
}

const getSearchResults = (query) => {
  const searchOptions = getSearchOptions()
  return miniSearch.search(query, searchOptions)
}

const getSuggestions = (query) => {
  return miniSearch.autoSuggest(query)
    .filter(({ suggestion, score }, _, [first]) => score > first.score / 4)
    .slice(0, 5)
}

const renderSearchResults = (results) => {
  $articleList.innerHTML = results.map(({ title, url, author }) => {
    return `<li class="Article">
    <h3>${title}</h3>
    <dl>
      <dt>Url: </dt> <dd><a href="${url}" target="_blank">${url}</a></dd>
      <dt>Author: </dt> <dd>${author}</dd>
    </dl>
    </li>`
  }).join('\n')

  if (results.length > 0) {
    $app.classList.add('hasResults')
  } else {
    $app.classList.remove('hasResults')
  }
}

const renderSuggestions = (suggestions) => {
  $suggestionList.innerHTML = suggestions.map(({ suggestion }) => {
    return `<li class="Suggestion">${suggestion}</li>`
  }).join('\n')

  if (suggestions.length > 0) {
    $app.classList.add('hasSuggestions')
  } else {
    $app.classList.remove('hasSuggestions')
  }
}

const selectSuggestion = (direction) => {
  const $suggestions = document.querySelectorAll('.Suggestion')
  const $selected = document.querySelector('.Suggestion.selected')
  const index = Array.from($suggestions).indexOf($selected)

  if (index > -1) {
    $suggestions[index].classList.remove('selected')
  }

  const nextIndex = Math.max(Math.min(index + direction, $suggestions.length - 1), 0)
  $suggestions[nextIndex].classList.add('selected')
  $searchInput.value = $suggestions[nextIndex].innerText
}

const getSearchOptions = () => {
  const formData = new FormData($options)
  const searchOptions = {
    processTerm: (term) => {
      if (typeof term === 'string') term = term.toLowerCase();
      // @ts-ignore
      const segmenter = Intl.Segmenter && new Intl.Segmenter("zh", { granularity: "word" });
      if (!segmenter) return term;
      const tokens = [];
      for (const seg of segmenter.segment(term)) {
        // @ts-ignore
        tokens.push(seg.segment);
      }
      return tokens;
    }
  }

  searchOptions.fuzzy = formData.has('fuzzy') ? 0.2 : false
  searchOptions.prefix = formData.has('prefix')
  searchOptions.fields = formData.getAll('fields')
  searchOptions.combineWith = formData.get('combineWith')


  return searchOptions
}

const capitalize = (string) => string.replace(/(\b\w)/gi, (char) => char.toUpperCase())