window.bubble.onText((text) => {
  document.getElementById('bubble').textContent = text
})
window.bubble.onSide((side) => {
  document.getElementById('bubble').classList.toggle('below-character', side === 'above')
})
