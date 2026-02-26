'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  HiOutlineEnvelope,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlinePaperAirplane,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineTrash,
  HiOutlineSparkles,
  HiOutlineDocumentText,
  HiOutlineCpuChip,
  HiOutlineArrowPath,
} from 'react-icons/hi2'

// ============================================================
// CONSTANTS
// ============================================================

const MANAGER_AGENT_ID = '69a032d6f8abd4bd5d76b5a4'
const DELIVERY_AGENT_ID = '69a032ed46d462ee9ae70482'
const SUB_AGENT_ID = '69a032c9784e34bde20926e3'
const STORAGE_KEY = 'email_campaigns_history'

const THEME_VARS = {
  '--background': '40 30% 96%',
  '--foreground': '30 25% 18%',
  '--card': '40 35% 98%',
  '--card-foreground': '30 25% 18%',
  '--popover': '40 40% 99%',
  '--popover-foreground': '30 25% 18%',
  '--primary': '25 55% 40%',
  '--primary-foreground': '40 30% 98%',
  '--secondary': '40 25% 90%',
  '--secondary-foreground': '30 25% 22%',
  '--accent': '15 60% 45%',
  '--accent-foreground': '40 30% 98%',
  '--destructive': '0 65% 50%',
  '--destructive-foreground': '40 30% 98%',
  '--muted': '40 20% 88%',
  '--muted-foreground': '30 15% 45%',
  '--border': '35 25% 82%',
  '--input': '35 20% 75%',
  '--ring': '25 55% 40%',
  '--sidebar-background': '40 28% 94%',
  '--sidebar-foreground': '30 25% 18%',
  '--sidebar-border': '35 22% 85%',
  '--sidebar-primary': '25 55% 40%',
  '--sidebar-primary-foreground': '40 30% 98%',
  '--sidebar-accent': '40 22% 88%',
  '--sidebar-accent-foreground': '30 25% 18%',
  '--radius': '0.5rem',
} as React.CSSProperties

// ============================================================
// TYPES
// ============================================================

interface Campaign {
  id: string
  name: string
  date: string
  status: 'draft' | 'sent'
  campaignGoal: string
  tone: string
  keyPoints: string
  recipientEmail: string
  recipientContext: string
  subject: string
  body: string
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

function extractDraftFromResponse(result: AIAgentResponse): { subject: string; body: string } {
  let data: any = result?.response?.result

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return { subject: '', body: data }
    }
  }

  if (data?.subject && data?.body) {
    return { subject: data.subject, body: data.body }
  }

  if (data?.response) {
    let nested = data.response
    if (typeof nested === 'string') {
      try {
        nested = JSON.parse(nested)
      } catch {
        return { subject: '', body: '' }
      }
    }
    if (nested?.subject && nested?.body) {
      return { subject: nested.subject, body: nested.body }
    }
  }

  if (data?.result) {
    let inner = data.result
    if (typeof inner === 'string') {
      try {
        inner = JSON.parse(inner)
      } catch {
        return { subject: '', body: '' }
      }
    }
    if (inner?.subject && inner?.body) {
      return { subject: inner.subject, body: inner.body }
    }
  }

  const msg = result?.response?.message || ''
  return { subject: '', body: msg }
}

function extractDeliveryFromResponse(result: AIAgentResponse): {
  status: string
  recipient_email: string
  message: string
} {
  let data: any = result?.response?.result

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return { status: 'unknown', recipient_email: '', message: data }
    }
  }

  return {
    status: data?.status || 'unknown',
    recipient_email: data?.recipient_email || '',
    message: data?.message || result?.response?.message || '',
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// ============================================================
// SAMPLE DATA
// ============================================================

const SAMPLE_CAMPAIGNS: Campaign[] = [
  {
    id: 'sample-1',
    name: 'Spring Sale Announcement',
    date: '2026-02-24T10:30:00.000Z',
    status: 'sent',
    campaignGoal: 'Announce our spring sale with 30% off across all product categories',
    tone: 'friendly',
    keyPoints:
      'Spring collection launch, 30% discount, code SPRING30, valid until March 31st',
    recipientEmail: 'sarah@example.com',
    recipientContext: 'Loyal customer, purchased 3 times in last quarter',
    subject: 'Unlock 30% Savings on Your Next Order',
    body: "Hi Sarah,\n\nI hope this message finds you well! As a valued customer, we wanted to share an exclusive offer just for you.\n\nFor a limited time, enjoy 30% off your next purchase. Whether you're looking to upgrade your toolkit or explore our newest arrivals, now is the perfect time.\n\nUse code SPRING30 at checkout before March 31st.\n\nLooking forward to helping you find exactly what you need!\n\nBest regards,\nThe Marketing Team",
  },
  {
    id: 'sample-2',
    name: 'Product Launch Teaser',
    date: '2026-02-22T14:15:00.000Z',
    status: 'draft',
    campaignGoal: 'Tease the upcoming launch of our new premium product line',
    tone: 'professional',
    keyPoints:
      'Exclusive preview, premium quality, limited first batch, waitlist signup',
    recipientEmail: 'james@company.com',
    recipientContext: 'VIP customer, early adopter segment',
    subject: 'Something Exciting Is Coming Your Way',
    body: 'Dear James,\n\nWe are thrilled to give you an exclusive first look at something we have been working on behind the scenes.\n\nOur new premium product line is designed with discerning customers like you in mind. Crafted with exceptional materials and attention to detail, this collection represents the best of what we offer.\n\nAs a valued VIP member, you will have priority access to our limited first batch.\n\nStay tuned for the official reveal next week.\n\nWarm regards,\nThe Product Team',
  },
  {
    id: 'sample-3',
    name: 'Re-engagement Campaign',
    date: '2026-02-20T09:00:00.000Z',
    status: 'sent',
    campaignGoal:
      'Re-engage dormant customers who have not purchased in 6 months',
    tone: 'casual',
    keyPoints:
      'We miss you, special comeback offer, 20% off, new features since last visit',
    recipientEmail: 'alex@email.com',
    recipientContext: 'Dormant customer, last purchase 7 months ago',
    subject: 'We Miss You! Here Is 20% Off to Welcome You Back',
    body: 'Hey Alex!\n\nIt has been a while since your last visit, and we have been busy making things even better for you.\n\nHere is what you have been missing:\n- Brand new product categories\n- Faster shipping options\n- Improved customer rewards program\n\nTo welcome you back, here is an exclusive 20% off code: COMEBACK20\n\nWe would love to see you again!\n\nCheers,\nThe Team',
  },
]

// ============================================================
// ERROR BOUNDARY
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">
              {this.state.error}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// SIDEBAR COMPONENT
// ============================================================

function CampaignSidebar({
  campaigns,
  activeCampaignId,
  onSelectCampaign,
  onNewCampaign,
  onDeleteCampaign,
}: {
  campaigns: Campaign[]
  activeCampaignId: string | null
  onSelectCampaign: (c: Campaign) => void
  onNewCampaign: () => void
  onDeleteCampaign: (id: string) => void
}) {
  return (
    <div
      className="w-[280px] min-w-[280px] border-r border-border flex flex-col h-screen"
      style={{ background: 'hsl(var(--sidebar-background))' }}
    >
      {/* Sidebar Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2.5 mb-4">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center shadow-sm"
            style={{ background: 'hsl(var(--primary))' }}
          >
            <HiOutlineEnvelope
              className="w-4.5 h-4.5"
              style={{ color: 'hsl(var(--primary-foreground))' }}
            />
          </div>
          <div>
            <h1 className="font-semibold text-sm text-foreground leading-tight">
              Email Campaign
            </h1>
            <p className="text-[11px] text-muted-foreground">
              Drafting & Sending
            </p>
          </div>
        </div>
        <Button
          onClick={onNewCampaign}
          className="w-full gap-2"
          size="sm"
        >
          <HiOutlinePlus className="w-4 h-4" />
          New Campaign
        </Button>
      </div>

      {/* History Label */}
      <div className="px-4 pt-4 pb-2">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
          Campaign History
        </p>
      </div>

      {/* History List */}
      <ScrollArea className="flex-1 px-3 pb-3">
        {campaigns.length === 0 ? (
          <div className="text-center py-10 px-4">
            <HiOutlineDocumentText className="w-9 h-9 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              No campaigns yet.
              <br />
              Create your first one above.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {campaigns.map((campaign) => {
              const isActive = campaign.id === activeCampaignId
              const dateStr = (() => {
                try {
                  return new Date(campaign.date).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })
                } catch {
                  return ''
                }
              })()
              return (
                <div
                  key={campaign.id}
                  onClick={() => onSelectCampaign(campaign)}
                  className={`group relative rounded-lg p-3 cursor-pointer transition-all duration-200 ${isActive ? 'bg-primary/10 border border-primary/20 shadow-sm' : 'hover:bg-muted/60 border border-transparent'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium truncate leading-snug ${isActive ? 'text-foreground' : 'text-foreground/80'}`}
                      >
                        {campaign.name || 'Untitled Campaign'}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[11px] text-muted-foreground">
                          {dateStr}
                        </span>
                        <Badge
                          variant={
                            campaign.status === 'sent' ? 'default' : 'secondary'
                          }
                          className="text-[10px] px-1.5 py-0 h-4"
                        >
                          {campaign.status === 'sent' ? 'Sent' : 'Draft'}
                        </Badge>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteCampaign(campaign.id)
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                      title="Delete campaign"
                    >
                      <HiOutlineTrash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

// ============================================================
// STATUS BAR COMPONENT
// ============================================================

function StatusBar({
  status,
  message,
  onDismiss,
}: {
  status: 'success' | 'error' | 'info' | null
  message: string
  onDismiss: () => void
}) {
  if (!status) return null

  const styles: Record<string, string> = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800',
  }

  return (
    <div
      className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg border text-sm transition-all duration-300 ${styles[status] || ''}`}
    >
      {status === 'success' && (
        <HiOutlineCheckCircle className="w-4.5 h-4.5 text-green-600 flex-shrink-0" />
      )}
      {status === 'error' && (
        <HiOutlineExclamationCircle className="w-4.5 h-4.5 text-red-600 flex-shrink-0" />
      )}
      {status === 'info' && (
        <HiOutlineArrowPath className="w-4.5 h-4.5 text-blue-600 flex-shrink-0 animate-spin" />
      )}
      <span className="flex-1 text-sm">{message}</span>
      <button
        onClick={onDismiss}
        className="text-current opacity-50 hover:opacity-100 transition-opacity text-xs font-medium flex-shrink-0 ml-2"
      >
        Dismiss
      </button>
    </div>
  )
}

// ============================================================
// AGENT STATUS COMPONENT
// ============================================================

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    {
      id: MANAGER_AGENT_ID,
      name: 'Email Campaign Coordinator',
      role: 'Drafts email campaigns (manager)',
    },
    {
      id: DELIVERY_AGENT_ID,
      name: 'Email Delivery Agent',
      role: 'Sends emails via Gmail',
    },
    {
      id: SUB_AGENT_ID,
      name: 'Email Drafting Agent',
      role: 'Sub-agent (managed internally)',
    },
  ]

  return (
    <Card className="shadow-md">
      <CardHeader className="pb-3 pt-4 px-5">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <HiOutlineCpuChip className="w-4 h-4 text-primary" />
          Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5 pb-4">
        <div className="space-y-1.5">
          {agents.map((agent) => {
            const isActive = activeAgentId === agent.id
            return (
              <div
                key={agent.id}
                className={`flex items-center gap-3 p-2 rounded-md transition-all duration-200 ${isActive ? 'bg-primary/5 border border-primary/15' : ''}`}
              >
                <div
                  className={`w-2 h-2 rounded-full flex-shrink-0 transition-colors ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground truncate">
                    {agent.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {agent.role}
                  </p>
                </div>
                {isActive && (
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 h-4 border-green-300 text-green-700"
                  >
                    Active
                  </Badge>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// MAIN PAGE COMPONENT
// ============================================================

export default function Page() {
  // Form state
  const [campaignGoal, setCampaignGoal] = useState('')
  const [tone, setTone] = useState('professional')
  const [keyPoints, setKeyPoints] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [recipientContext, setRecipientContext] = useState('')

  // Draft state
  const [draftSubject, setDraftSubject] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [hasDraft, setHasDraft] = useState(false)

  // Campaign history
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null)

  // Loading and status
  const [generatingDraft, setGeneratingDraft] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [statusNotification, setStatusNotification] = useState<{
    status: 'success' | 'error' | 'info'
    message: string
  } | null>(null)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Load campaigns from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setCampaigns(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save campaigns to localStorage
  const saveCampaigns = useCallback((updatedCampaigns: Campaign[]) => {
    setCampaigns(updatedCampaigns)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedCampaigns))
    } catch {
      // ignore storage errors
    }
  }, [])

  // Reset form
  const resetForm = useCallback(() => {
    setCampaignGoal('')
    setTone('professional')
    setKeyPoints('')
    setRecipientEmail('')
    setRecipientContext('')
    setDraftSubject('')
    setDraftBody('')
    setHasDraft(false)
    setActiveCampaignId(null)
    setStatusNotification(null)
    setShowSampleData(false)
  }, [])

  // Handle sample data toggle
  const handleSampleToggle = useCallback(
    (checked: boolean) => {
      setShowSampleData(checked)
      if (checked) {
        const sample = SAMPLE_CAMPAIGNS[0]
        setCampaignGoal(sample.campaignGoal)
        setTone(sample.tone)
        setKeyPoints(sample.keyPoints)
        setRecipientEmail(sample.recipientEmail)
        setRecipientContext(sample.recipientContext)
        setDraftSubject(sample.subject)
        setDraftBody(sample.body)
        setHasDraft(true)
        setCampaigns(SAMPLE_CAMPAIGNS)
        setActiveCampaignId(sample.id)
      } else {
        resetForm()
        setCampaigns([])
        setActiveCampaignId(null)
        try {
          localStorage.removeItem(STORAGE_KEY)
        } catch {
          // ignore
        }
      }
    },
    [resetForm]
  )

  // Select a campaign from history
  const handleSelectCampaign = useCallback((campaign: Campaign) => {
    setCampaignGoal(campaign.campaignGoal)
    setTone(campaign.tone)
    setKeyPoints(campaign.keyPoints)
    setRecipientEmail(campaign.recipientEmail)
    setRecipientContext(campaign.recipientContext)
    setDraftSubject(campaign.subject)
    setDraftBody(campaign.body)
    setHasDraft(!!(campaign.subject || campaign.body))
    setActiveCampaignId(campaign.id)
    setStatusNotification(null)
  }, [])

  // Delete a campaign from history
  const handleDeleteCampaign = useCallback(
    (id: string) => {
      const updated = campaigns.filter((c) => c.id !== id)
      saveCampaigns(updated)
      if (activeCampaignId === id) {
        resetForm()
      }
    },
    [campaigns, activeCampaignId, saveCampaigns, resetForm]
  )

  // Generate Draft via Manager Agent
  const handleGenerateDraft = async () => {
    if (!campaignGoal.trim()) {
      setStatusNotification({
        status: 'error',
        message: 'Please enter a campaign goal before generating a draft.',
      })
      return
    }
    if (!recipientEmail.trim()) {
      setStatusNotification({
        status: 'error',
        message: 'Please enter a recipient email address.',
      })
      return
    }

    setGeneratingDraft(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    setStatusNotification({
      status: 'info',
      message: 'Generating your email draft. This may take a moment...',
    })
    setHasDraft(false)
    setDraftSubject('')
    setDraftBody('')

    try {
      const message = `Campaign Goal: ${campaignGoal}\nTone: ${tone}\nKey Points: ${keyPoints}\nRecipient Email: ${recipientEmail}\nRecipient Name/Context: ${recipientContext}`
      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      if (result?.success) {
        const draft = extractDraftFromResponse(result)
        setDraftSubject(draft.subject)
        setDraftBody(draft.body)
        setHasDraft(true)
        setStatusNotification({
          status: 'success',
          message:
            'Email draft generated successfully! Review and edit below before sending.',
        })

        // Save to campaign history
        const newCampaign: Campaign = {
          id: generateId(),
          name: campaignGoal.slice(0, 50),
          date: new Date().toISOString(),
          status: 'draft',
          campaignGoal,
          tone,
          keyPoints,
          recipientEmail,
          recipientContext,
          subject: draft.subject,
          body: draft.body,
        }
        const updated = [newCampaign, ...campaigns]
        saveCampaigns(updated)
        setActiveCampaignId(newCampaign.id)
      } else {
        const errMsg =
          result?.error ||
          result?.response?.message ||
          'Failed to generate draft. Please try again.'
        setStatusNotification({ status: 'error', message: errMsg })
      }
    } catch {
      setStatusNotification({
        status: 'error',
        message: 'An unexpected error occurred. Please try again.',
      })
    } finally {
      setGeneratingDraft(false)
      setActiveAgentId(null)
    }
  }

  // Send Email via Delivery Agent
  const handleSendEmail = async () => {
    if (!recipientEmail.trim()) {
      setStatusNotification({
        status: 'error',
        message: 'Recipient email is required to send.',
      })
      return
    }
    if (!draftSubject.trim() && !draftBody.trim()) {
      setStatusNotification({
        status: 'error',
        message: 'Please generate or write an email draft first.',
      })
      return
    }

    setSendingEmail(true)
    setActiveAgentId(DELIVERY_AGENT_ID)
    setStatusNotification({
      status: 'info',
      message: 'Sending your email...',
    })

    try {
      const message = `Send this email:\nRecipient Email: ${recipientEmail}\nSubject: ${draftSubject}\nBody: ${draftBody}`
      const result = await callAIAgent(message, DELIVERY_AGENT_ID)

      if (result?.success) {
        const delivery = extractDeliveryFromResponse(result)

        if (
          delivery.status === 'sent' ||
          delivery.status === 'success' ||
          delivery.status?.toLowerCase().includes('sent') ||
          delivery.status?.toLowerCase().includes('success')
        ) {
          setStatusNotification({
            status: 'success',
            message:
              delivery.message ||
              `Email sent successfully to ${delivery.recipient_email || recipientEmail}!`,
          })

          // Update campaign status in history
          if (activeCampaignId) {
            const updated = campaigns.map((c) =>
              c.id === activeCampaignId
                ? {
                    ...c,
                    status: 'sent' as const,
                    subject: draftSubject,
                    body: draftBody,
                  }
                : c
            )
            saveCampaigns(updated)
          }
        } else {
          setStatusNotification({
            status: 'error',
            message:
              delivery.message ||
              'Email delivery may have failed. Please check and try again.',
          })
        }
      } else {
        const errMsg =
          result?.error ||
          result?.response?.message ||
          'Failed to send email. Please try again.'
        setStatusNotification({ status: 'error', message: errMsg })
      }
    } catch {
      setStatusNotification({
        status: 'error',
        message:
          'An unexpected error occurred while sending. Please try again.',
      })
    } finally {
      setSendingEmail(false)
      setActiveAgentId(null)
    }
  }

  const displayCampaigns =
    showSampleData && campaigns.length === 0 ? SAMPLE_CAMPAIGNS : campaigns

  return (
    <ErrorBoundary>
      <div
        style={THEME_VARS}
        className="min-h-screen bg-background text-foreground font-sans"
      >
        <div className="flex h-screen overflow-hidden">
          {/* Sidebar */}
          <CampaignSidebar
            campaigns={displayCampaigns}
            activeCampaignId={activeCampaignId}
            onSelectCampaign={handleSelectCampaign}
            onNewCampaign={resetForm}
            onDeleteCampaign={handleDeleteCampaign}
          />

          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Sticky Header */}
            <header
              className="sticky top-0 z-10 border-b border-border px-6 py-3.5 flex items-center justify-between"
              style={{ background: 'hsl(var(--card))' }}
            >
              <div className="flex items-center gap-3">
                <HiOutlinePencilSquare className="w-5 h-5 text-primary" />
                <div>
                  <h1 className="font-semibold text-foreground text-base leading-tight">
                    Email Campaign Studio
                  </h1>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Draft, customize, and send professional email campaigns
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Label
                  htmlFor="sample-toggle"
                  className="text-xs text-muted-foreground cursor-pointer select-none"
                >
                  Sample Data
                </Label>
                <Switch
                  id="sample-toggle"
                  checked={showSampleData}
                  onCheckedChange={handleSampleToggle}
                />
              </div>
            </header>

            {/* Scrollable Content Area */}
            <ScrollArea className="flex-1">
              <div className="max-w-4xl mx-auto px-6 py-6 space-y-6 pb-12">
                {/* Status Notification */}
                {statusNotification && (
                  <StatusBar
                    status={statusNotification.status}
                    message={statusNotification.message}
                    onDismiss={() => setStatusNotification(null)}
                  />
                )}

                {/* Campaign Brief Form */}
                <Card className="shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <HiOutlineSparkles className="w-4 h-4 text-primary" />
                      Campaign Brief
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Describe your campaign and the AI will generate a
                      professional email draft for you.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Campaign Goal */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="campaign-goal"
                        className="text-sm font-medium"
                      >
                        Campaign Goal{' '}
                        <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="campaign-goal"
                        placeholder="Describe your campaign goal... (e.g., Announce spring sale with 30% discount)"
                        value={campaignGoal}
                        onChange={(e) => setCampaignGoal(e.target.value)}
                        disabled={generatingDraft}
                        className="text-sm"
                      />
                    </div>

                    {/* Tone & Recipient Email Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="tone" className="text-sm font-medium">
                          Tone
                        </Label>
                        <Select
                          value={tone}
                          onValueChange={setTone}
                          disabled={generatingDraft}
                        >
                          <SelectTrigger id="tone" className="text-sm">
                            <SelectValue placeholder="Select tone" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="professional">
                              Professional
                            </SelectItem>
                            <SelectItem value="friendly">Friendly</SelectItem>
                            <SelectItem value="urgent">Urgent</SelectItem>
                            <SelectItem value="casual">Casual</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="recipient-email"
                          className="text-sm font-medium"
                        >
                          Recipient Email{' '}
                          <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="recipient-email"
                          type="email"
                          placeholder="recipient@example.com"
                          value={recipientEmail}
                          onChange={(e) => setRecipientEmail(e.target.value)}
                          disabled={generatingDraft}
                          className="text-sm"
                        />
                      </div>
                    </div>

                    {/* Recipient Context */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="recipient-context"
                        className="text-sm font-medium"
                      >
                        Recipient Name / Context
                      </Label>
                      <Input
                        id="recipient-context"
                        placeholder="e.g., Sarah, loyal customer who purchased 3 times last quarter"
                        value={recipientContext}
                        onChange={(e) => setRecipientContext(e.target.value)}
                        disabled={generatingDraft}
                        className="text-sm"
                      />
                    </div>

                    {/* Key Points */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="key-points"
                        className="text-sm font-medium"
                      >
                        Key Talking Points
                      </Label>
                      <Textarea
                        id="key-points"
                        placeholder={'List your key talking points...\ne.g., 30% discount code SAVE30\nValid until March 15th\nNew spring collection'}
                        value={keyPoints}
                        onChange={(e) => setKeyPoints(e.target.value)}
                        disabled={generatingDraft}
                        rows={3}
                        className="text-sm resize-none"
                      />
                    </div>

                    {/* Generate Button */}
                    <Button
                      onClick={handleGenerateDraft}
                      disabled={
                        generatingDraft ||
                        !campaignGoal.trim() ||
                        !recipientEmail.trim()
                      }
                      className="w-full gap-2 h-10 text-sm font-medium"
                    >
                      {generatingDraft ? (
                        <>
                          <HiOutlineArrowPath className="w-4 h-4 animate-spin" />
                          Generating Draft...
                        </>
                      ) : (
                        <>
                          <HiOutlineSparkles className="w-4 h-4" />
                          Generate Draft
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>

                {/* Email Preview Panel */}
                <Card className="shadow-md">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <HiOutlineEnvelope className="w-4 h-4 text-primary" />
                      Email Preview
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      {hasDraft
                        ? 'Review and edit the generated email before sending.'
                        : 'Your generated email draft will appear here.'}
                    </p>
                  </CardHeader>
                  <CardContent>
                    {generatingDraft ? (
                      /* Loading Skeleton */
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Skeleton className="h-3 w-10" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                        <div className="space-y-2">
                          <Skeleton className="h-3 w-10" />
                          <Skeleton className="h-40 w-full" />
                        </div>
                        <div className="flex gap-3">
                          <Skeleton className="h-10 flex-1" />
                          <Skeleton className="h-10 w-20" />
                        </div>
                      </div>
                    ) : hasDraft ? (
                      /* Draft Content */
                      <div className="space-y-4">
                        {/* Recipient Display */}
                        <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-muted/40 border border-border/60">
                          <span className="text-xs font-medium text-muted-foreground min-w-[24px]">
                            To:
                          </span>
                          <span className="text-sm text-foreground">
                            {recipientEmail || 'No recipient set'}
                          </span>
                          {recipientContext && (
                            <span className="text-xs text-muted-foreground ml-1">
                              ({recipientContext})
                            </span>
                          )}
                        </div>

                        {/* Subject */}
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="draft-subject"
                            className="text-sm font-medium"
                          >
                            Subject
                          </Label>
                          <Input
                            id="draft-subject"
                            value={draftSubject}
                            onChange={(e) => setDraftSubject(e.target.value)}
                            disabled={sendingEmail}
                            className="text-sm font-medium"
                            placeholder="Email subject line"
                          />
                        </div>

                        {/* Body */}
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="draft-body"
                            className="text-sm font-medium"
                          >
                            Body
                          </Label>
                          <Textarea
                            id="draft-body"
                            value={draftBody}
                            onChange={(e) => setDraftBody(e.target.value)}
                            disabled={sendingEmail}
                            rows={14}
                            className="text-sm leading-relaxed resize-none"
                            placeholder="Email body content"
                          />
                        </div>

                        <Separator />

                        {/* Actions */}
                        <div className="flex items-center gap-3">
                          <Button
                            onClick={handleSendEmail}
                            disabled={sendingEmail || !recipientEmail.trim()}
                            className="gap-2 flex-1 h-10 text-sm font-medium"
                            style={{
                              background: 'hsl(var(--accent))',
                              color: 'hsl(var(--accent-foreground))',
                            }}
                          >
                            {sendingEmail ? (
                              <>
                                <HiOutlineArrowPath className="w-4 h-4 animate-spin" />
                                Sending...
                              </>
                            ) : (
                              <>
                                <HiOutlinePaperAirplane className="w-4 h-4" />
                                Send Email
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={resetForm}
                            disabled={sendingEmail}
                            className="gap-2 text-sm"
                          >
                            <HiOutlinePlus className="w-4 h-4" />
                            New
                          </Button>
                        </div>
                      </div>
                    ) : (
                      /* Empty State */
                      <div className="text-center py-14 px-6">
                        <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-muted/50 border border-border/40">
                          <HiOutlineEnvelope className="w-8 h-8 text-muted-foreground/40" />
                        </div>
                        <h3 className="font-medium text-foreground mb-1.5">
                          No Draft Yet
                        </h3>
                        <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                          Fill in the Campaign Brief above with your goal, tone,
                          and recipient details, then click{' '}
                          <span className="font-medium text-foreground">
                            Generate Draft
                          </span>{' '}
                          to create a professional email.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Agent Status Panel */}
                <AgentStatusPanel activeAgentId={activeAgentId} />
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
