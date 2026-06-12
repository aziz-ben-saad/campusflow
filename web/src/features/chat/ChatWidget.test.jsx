import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AuthContext } from '../auth/AuthProvider'
import ChatWidget from './ChatWidget'
import { sendChatMessage } from './api'

vi.mock('./api', () => ({
  sendChatMessage: vi.fn(),
}))

function renderWith(user) {
  const fakeAuth = { user, isAuthenticated: !!user, isLoading: false }
  return render(
    <AuthContext.Provider value={fakeAuth}>
      <ChatWidget />
    </AuthContext.Provider>,
  )
}

describe('ChatWidget', () => {
  beforeEach(() => {
    sendChatMessage.mockReset()
  })

  it('renders nothing for non-students', () => {
    const { container } = renderWith({ name: 'X', roles: ['teacher'] })
    expect(container.firstChild).toBeNull()
  })

  it('shows the launcher button for students', () => {
    renderWith({ name: 'Imen', roles: ['student'] })
    expect(screen.getByLabelText(/Ouvrir l'assistant/i)).toBeInTheDocument()
  })

  it('opens the panel and shows the welcome message', () => {
    renderWith({ name: 'Imen', roles: ['student'] })
    fireEvent.click(screen.getByLabelText(/Ouvrir l'assistant/i))
    expect(screen.getByText('Assistant CampusFlow')).toBeInTheDocument()
    expect(screen.getByText(/Bonjour ! Je suis l'assistant CampusFlow/i)).toBeInTheDocument()
  })

  it('sends a message and renders the assistant reply', async () => {
    sendChatMessage.mockResolvedValue({ message: 'Va dans "Mes absences".' })
    renderWith({ name: 'Imen', roles: ['student'] })

    fireEvent.click(screen.getByLabelText(/Ouvrir l'assistant/i))
    const textarea = screen.getByPlaceholderText(/Posez votre question/i)
    fireEvent.change(textarea, { target: { value: 'Comment voir mes absences ?' } })
    fireEvent.click(screen.getByLabelText('Envoyer'))

    expect(screen.getByText('Comment voir mes absences ?')).toBeInTheDocument()
    expect(await screen.findByText('Va dans "Mes absences".')).toBeInTheDocument()
    expect(sendChatMessage).toHaveBeenCalledWith({
      messages: [{ role: 'user', content: 'Comment voir mes absences ?' }],
    })
  })

  it('renders the upstream error message on failure', async () => {
    sendChatMessage.mockRejectedValue({
      response: { data: { message: 'Trop de demandes — patientez une minute.' } },
    })
    renderWith({ name: 'Imen', roles: ['student'] })

    fireEvent.click(screen.getByLabelText(/Ouvrir l'assistant/i))
    fireEvent.change(screen.getByPlaceholderText(/Posez votre question/i), {
      target: { value: 'salut' },
    })
    fireEvent.click(screen.getByLabelText('Envoyer'))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Trop de demandes/i)
  })
})
